// THE COLLECTOR, to look at (src/flight/course.ts SHIP): the thing CULL's pieces go home in. Two hulls as long as
// a street, a lane of sea between them that you fly down: plate over plate, pipes along the walls, and in every
// other bay, lit amber, a piece of somewhere (src/render/flight/pieces.ts), clamped and labelled. Beams and struts
// cross from hull to hull, and two clamps come out at you. Its heart hangs at the far end (src/render/flight/craft.ts).
// With that gone it breaks: the hulls roll outward, burning, and slide under.
import * as THREE from 'three';
import { SHIP, type Solid } from '../../flight/course';
import { type Finish, chamfer, hose, lamp, paint, parts, plate, rod, turned, wear } from '../armour';
import { pieceMat, pieces } from './pieces';
import { unmake } from './unmade';

const LEN = SHIP.d1 - SHIP.d0;
/** A bay's length. */
const BAY = 20;

export class ShipMesh {
  readonly root = new THREE.Group();
  private readonly hulls: THREE.Group[] = [];
  private readonly spans: { g: THREE.Group; s: Solid; home: THREE.Vector3 }[] = [];
  private readonly glow = lamp('#ffb040');
  private readonly red = lamp('#ff3a4a');
  private readonly mats: Finish;

  constructor(solids: readonly Solid[]) {
    const skin = (c: string, o: Parameters<typeof paint>[1] = {}) => unmake(paint(c, { metal: 0.45, rough: 0.8, worn: 0.6, ...o }), { holes: 0.1 });
    this.mats = { hull: skin('#7a7f8c'), dark: skin('#2a2d36'), trim: skin('#c23a34', { worn: 0.9 }), steel: skin('#9aa0aa', { metal: 0.8 }), frame: skin('#3c404a', { metal: 0.7 }), glow: this.glow, red: this.red, back: lamp('#5a2c08') };
    const bays = Math.floor(LEN / BAY);
    const goods = pieceMat({ emissive: '#ffffff', emissiveIntensity: 0.05 });
    unmake(goods);
    for (const s of [-1, 1]) {
      const h = new THREE.Group();
      h.position.set(SHIP.x + s * SHIP.wall, 0, -SHIP.d0);
      const flip = new THREE.Group();
      flip.scale.x = s;
      h.add(flip);
      wear(flip, parts('collectorHull', (f) => {
        // (x 0 is its inner wall, out along +x; it runs along -z)
        f.put('dark', chamfer(38, 46, LEN - 6, 2, {}), 24, 15, -LEN / 2);
        for (let i = 0; i < bays; i++) {
          const z = -(i + 0.5) * BAY, open = i % 2 === 1;
          f.at(0, 0, z, () => {
            f.put('hull', chamfer(5, 9, BAY - 0.7, 0.8), 3.2, 1.5, 0).put('hull', chamfer(6, 7, BAY - 0.7, 0.8), 3.6, 34.5, 0).put('trim', chamfer(5.2, 1.2, BAY - 0.7, 0.3), 3.0, 30, 0);
            for (const e of [-1, 1]) f.put('frame', chamfer(3.4, 32, 1.8, 0.4), 2, 17, (e * (BAY - 1.8)) / 2);
            f.put('red', new THREE.BoxGeometry(0.3, 0.35, BAY * 0.7), 0.3, 6.4, 0);
            if (open) {
              // A bay: lit from the back, a shelf, bars over it
              f.put('back', new THREE.BoxGeometry(0.4, 21, BAY - 4), 5.2, 17.5, 0).put('steel', chamfer(6, 0.7, BAY - 4, 0.2), 3.4, 8, 0);
              for (let k = -2; k <= 2; k++) f.put('frame', rod(0.18, 22, 8), 0.7, 18, k * 3.1);
              f.put('glow', new THREE.BoxGeometry(0.5, 0.5, BAY - 5), 2.4, 28.4, 0).put('glow', new THREE.BoxGeometry(0.5, 0.4, BAY - 5), 1.2, 8.6, 0);
            } else {
              for (let k = 0; k < 3; k++) for (const e of [-1, 1]) f.put(k === 1 && e > 0 ? 'trim' : 'hull', chamfer(2.2 + ((i * 7 + k * 3) % 3) * 0.5, 6.6, 7.6, 0.4), 2.6, 10.6 + k * 7.1, e * 4.1);
              f.put('steel', turned([[0, 0], [2.2, 0], [2.4, 0.5], [1.6, 0.9], [1.5, 1.6], [0, 1.6]], 20), 1.4, 17.7, 0, 0, 0, Math.PI / 2).put('glow', new THREE.BoxGeometry(0.5, 0.3, 4), 1.2, 24.6, 4.1);
            }
            for (let k = 0; k < 3; k++) f.put('steel', rod(0.34 + k * 0.1, BAY, 10), 0.5, 3.4 - k * 1.2, 0, Math.PI / 2);
            f.put('frame', hose([[0.4, 30, -6], [-0.5, 25, -3], [0.2, 22, 1], [0.5, 29, 5]], 0.22, 12));
            // On deck: a run of boxes, a mast now and then
            f.put(i % 3 ? 'hull' : 'dark', chamfer(12, 5 + (i % 4) * 2.4, BAY * 0.7, 0.8, { tx: 0.86 }), 16 + (i % 2) * 6, 40, 0);
            if (i % 4 === 0) f.put('frame', chamfer(1.4, 22, 1.4, 0.3, { tx: 0.4, tz: 0.4 }), 9, 49, 0).put('red', new THREE.SphereGeometry(0.7, 10, 8), 9, 60.6, 0).put('steel', chamfer(8, 0.5, 0.8, 0.1), 9, 54, 0);
          });
        }
        // Its near end, a slab face you come at; its far one, a ram
        for (const [z, y0] of [[1, 0], [-LEN - 1, 0]] as const) f.put('hull', plate([[0.4, -6], [40, -6], [42, 30], [34, 40], [3, 40], [0.4, 34]], 5, 0.8), 0, y0, z).put('trim', plate([[5, 8], [36, 8], [38, 12], [5, 12]], 6, 0.3), 0, y0, z).put('trim', plate([[5, 24], [38, 24], [37, 27], [5, 27]], 6, 0.3), 0, y0, z);
        for (let k = 0; k < 4; k++) f.put('glow', chamfer(4.4, 2.2, 6.4, 0.3), 9.5 + k * 7.4, 18, 1).put('red', new THREE.BoxGeometry(0.6, 26, 0.6), 1.2, 17, 3.9);
        // A bridge on top
        f.at(20, 44, -LEN * 0.72, () => { f.put('hull', chamfer(18, 10, 26, 1.4, { tx: 0.8, tz: 0.8 }), 0, 4, 0).put('glow', chamfer(17.4, 1.6, 23, 0.3), 0, 6.6, 0).put('dark', chamfer(12, 4, 16, 1), 0, 11, 0).put('steel', turned([[0, 0], [3, 0], [4.6, 1.6], [4.4, 1.9], [0, 0.7]], 24), 0, 16, 0, 0.5); });
      }, 0.09), this.mats);
      // What it's carrying
      for (let i = 1; i < bays; i += 2) {
        const p = new THREE.Mesh(pieces()[(i + (s > 0 ? 2 : 0)) % 6], goods);
        p.position.set(s * 3.4, 9.6, -(i + 0.5) * BAY);
        p.scale.setScalar(1.15);
        p.rotation.y = -s * (Math.PI / 2) * (i % 4 === 1 ? 0.9 : 1.1);
        h.add(p);
      }
      this.root.add(h);
      this.hulls.push(h);
    }
    for (const s of solids) {
      if (!s.ship) continue;
      const g = new THREE.Group(), w = s.max.x - s.min.x, t = s.max.y - s.min.y, d = s.max.z - s.min.z;
      const clamp = !!s.near, across = w > t;
      wear(g, parts(`collectorSpan${w.toFixed(1)}_${t.toFixed(1)}_${clamp}`, (f) => {
        if (across) {
          // A beam: a deck above and below, crossed bracing between, lamps under it
          const n = Math.round(w / 6);
          f.put('hull', chamfer(w, Math.min(2, t * 0.32), d, 0.3), 0, t / 2 - Math.min(1, t * 0.16), 0).put('hull', chamfer(w, Math.min(2, t * 0.32), d, 0.3), 0, -t / 2 + Math.min(1, t * 0.16), 0).put('dark', chamfer(w, t * 0.5, d * 0.6, 0.2));
          for (let i = 0; i < n; i++) { const x = -w / 2 + (i + 0.5) * (w / n); for (const e of [-1, 1]) f.put('steel', chamfer(Math.hypot(w / n, t * 0.5), 0.5, 0.5, 0.1), x, 0, e * d * 0.4, 0, 0, (i % 2 ? 1 : -1) * Math.atan2(t * 0.5, w / n)); f.put(i % 2 ? 'glow' : 'red', chamfer(1.6, 0.4, 0.4, 0.1), x, -t / 2 + 0.5, d / 2); }
          for (const y of [-1, 1]) f.put('trim', chamfer(w, 0.5, d + 0.3, 0.1), 0, y * (t / 2 - 0.5), 0);
        } else {
          // A strut (or a clamp, with jaws): plated, ringed, lit down its corners
          f.put('hull', chamfer(w * 0.96, t, d * 0.96, Math.min(1, w * 0.12))).put('dark', chamfer(w, t * 0.9, d * 0.5, 0.3));
          for (let y = -t / 2 + 3; y < t / 2; y += 6) f.put('frame', chamfer(w + 0.4, 1.4, d + 0.4, 0.3), 0, y, 0).put('glow', chamfer(Math.min(3, w * 0.5), 0.4, d + 0.7, 0.1), 0, y + 2.6, 0);
          if (clamp) for (const e of [-1, 1]) f.put('trim', chamfer(1.4, t, d + 0.8, 0.4), (e * (w - 1.2)) / 2, 0, 0).put('red', new THREE.BoxGeometry(0.4, t * 0.8, 0.5), (e * w) / 2, 0, d / 2 + 0.3);
        }
      }, 0.12), this.mats);
      g.position.set((s.min.x + s.max.x) / 2, (s.min.y + s.max.y) / 2, (s.min.z + s.max.z) / 2);
      this.root.add(g);
      this.spans.push({ g, s, home: g.position.clone() });
    }
  }

  /** `d`: the camera's; `off`: how far a solid still is from home; `sunk`: seconds since its heart broke (-1: it
   *  hasn't). */
  update(d: number, time: number, off: (s: Solid) => number, sunk: number): void {
    this.root.visible = d > SHIP.d0 - 700 && d < SHIP.d1 + 60 && sunk < 14;
    if (!this.root.visible) return;
    const blink = sunk < 0 ? 0.75 + 0.25 * Math.sin(time * 3) : Math.random() < 0.6 ? 0.15 : 1.2;
    this.glow.color.set('#ffb040').multiplyScalar(sunk < 0 ? 1.1 : blink);
    this.red.color.set('#ff3a4a').multiplyScalar(blink * 1.2);
    const t = Math.max(0, sunk);
    this.hulls.forEach((h, i) => {
      const s = i ? 1 : -1;
      h.position.x = SHIP.x + s * (SHIP.wall + t * 2.4 + t * t * 0.3);
      h.position.y = -t * t * 0.55 + (t > 0 ? Math.sin(t * 23) * 0.12 : 0);
      h.rotation.z = -s * Math.min(0.5, t * 0.055);
      h.rotation.x = (i ? 1 : -1) * t * 0.006;
    });
    for (const { g, s, home } of this.spans) {
      g.position.copy(home);
      if (s.near?.axis === 'x') g.position.x += off(s);
      if (t > 0) { g.position.y -= t * t * 9; g.rotation.z = t * 0.3 * (home.y > 15 ? 1 : -1); }
    }
  }
}
