// The machines over the void (src/flight/flight.ts), their shots, your lasers and Ultra Blasts.
//  - dart: a black wedge of plate over a gunmetal frame, swept fins, a red eye down its nose, its engine burning.
//  - kite: an amber diamond, plated, a lens in the middle of it, inside a spinning square of rail.
//  - spinner: three ground white blades round a turbine hub, turning, their edges lit.
//  - pylon: a twin gun on a geared collar, its barrels following you.
//  - panel: a slab of SKYBOX's sky, flung end over end.
//  - strip: a link in a snake of triangles: a glowing prism in a frame, its colour running down the line.
//  - seeker: a dark ball of plates, horned, four fins behind, its red light pulsing faster as it nears you.
//  - carrier: a long gunmetal ship, plated, its hangar lit amber under its nose, two engines burning.
//  - heart: the Collector's: a ball of amber light in two turning cages, hung in a yoke.
import * as THREE from 'three';
import { type Craft, type FlightSim, type FlyerKind, GLIDER } from '../../flight/flight';
import { type Finish, ball, chamfer, paint, parts, plate, rod, turned, wear } from '../armour';
import { skyTexture } from './sky';

const WHITE = new THREE.MeshStandardMaterial({ color: '#e8eaf0', roughness: 0.4, metalness: 0.2, flatShading: true });
const EYE = new THREE.MeshBasicMaterial({ color: '#ff3a5a' });
const GLOW = (c: string) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false });
const ENGINE = GLOW('#ff7a30');
const ENGINE_BLUE = GLOW('#8ad8ff');

function part(to: THREE.Object3D, geo: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh {
  const mesh = new THREE.Mesh(geo, m);
  mesh.position.set(x, y, z);
  to.add(mesh);
  return mesh;
}

interface CraftModel {
  root: THREE.Group;
  /** What turns (the kite's frame, the spinner's blades, the pylon's gun, the panel). */
  spin: THREE.Object3D;
  /** Its materials to flash white when hit. */
  flashes: THREE.MeshStandardMaterial[];
  /** What pulses (a seeker's light, engines). */
  pulse?: THREE.Object3D[];
  /** Its own colour, to set (a strip's link). */
  tint?: THREE.MeshStandardMaterial;
}

function build(kind: FlyerKind): CraftModel {
  const root = new THREE.Group();
  const spin = new THREE.Group();
  root.add(spin);
  const own = (m: THREE.MeshStandardMaterial) => m.clone();
  // (its paint's its own, to flash when it's hit)
  const skins = (o: Record<string, [string, Parameters<typeof paint>[1]?]>): { mats: Finish; flashes: THREE.MeshStandardMaterial[] } => {
    const mats: Finish = { eye: EYE }, flashes: THREE.MeshStandardMaterial[] = [];
    for (const [k, [c, x]] of Object.entries(o)) { const m = paint(c, { metal: 0.45, rough: 0.8, worn: 0.6, emissive: '#000000', ...x }); mats[k] = m; flashes.push(m); }
    return { mats, flashes };
  };
  if (kind === 'dart') {
    // Faces +z (toward you, mostly): a wedge of plate, swept fins, the eye at its nose
    const { mats, flashes: hull } = skins({ hull: ['#2c2f3a', { metal: 0.6 }], trim: ['#b0222e', { worn: 0.9 }], steel: ['#8d93a0', { metal: 0.85 }] });
    wear(spin, parts('flyDart', (f) => {
      f.put('steel', chamfer(0.7, 0.5, 2.6, 0.12, { tx: 0.7 }), 0, 0, -0.1);
      f.twice(() => {
        f.put('hull', plate([[0.04, 1.9], [0.34, 1.2], [0.95, -0.5], [0.8, -1.4], [0.1, -1.2]], 0.16, 0.04), 0, 0.2, 0, Math.PI / 2, 0, -0.16).put('hull', plate([[0.04, 1.6], [0.3, 1.0], [0.8, -0.5], [0.66, -1.3], [0.1, -1.2]], 0.12, 0.04), 0, -0.18, 0, Math.PI / 2, 0, 0.14);
        f.put('trim', plate([[0.6, 0.5], [2.1, -0.9], [2.2, -1.7], [0.7, -0.9]], 0.1, 0.03), 0, 0.02, 0, Math.PI / 2).put('hull', plate([[0.6, 0.3], [1.7, -0.75], [1.75, -1.2], [0.7, -0.7]], 0.18, 0.04), 0, 0.02, 0, Math.PI / 2);
        f.put('hull', plate([[-0.5, 0], [0.4, 0], [-0.1, 0.8], [-0.6, 0.9]], 0.08, 0.03), 2.05, 0, -1.3, 0, Math.PI / 2, 0.25).put('eye', new THREE.BoxGeometry(0.05, 0.08, 0.7), 1.98, 0.35, -1.3);
        f.put('steel', rod(0.09, 1.5, 10), 0.72, -0.16, 0.5, Math.PI / 2).put('steel', rod(0.16, 0.5, 10), 0.72, -0.16, -0.1, Math.PI / 2);
      });
      f.put('trim', chamfer(0.14, 0.3, 1.7, 0.05, { tz: 0.6 }), 0, 0.38, -0.5).put('steel', turned([[0, 0], [0.4, 0], [0.42, 0.3], [0.3, 0.5], [0.26, 0.5], [0.3, 0.1], [0, 0.1]], 16), 0, 0, -1.4, -Math.PI / 2);
    }, 0.7), mats);
    part(spin, new THREE.SphereGeometry(0.26, 14, 10), EYE, 0, 0.12, 1.25);
    const flame = part(spin, new THREE.ConeGeometry(0.28, 1.6, 10).rotateX(-Math.PI / 2), ENGINE, 0, 0, -2.6);
    return { root, spin, flashes: hull, pulse: [flame] };
  }
  if (kind === 'strip') {
    // A link: a three-sided prism, glowing, its edges lit
    const body = new THREE.MeshStandardMaterial({ color: '#3cf0ff', emissive: '#3cf0ff', emissiveIntensity: 0.8, roughness: 0.3, metalness: 0.2, flatShading: true });
    const prism = new THREE.CylinderGeometry(1.3, 1.3, 0.7, 3).rotateX(Math.PI / 2);
    part(spin, prism, body);
    const edges = new THREE.LineSegments(new THREE.EdgesGeometry(prism), new THREE.LineBasicMaterial({ color: '#ffffff' }));
    spin.add(edges);
    wear(spin, parts('flyStrip', (f) => { for (let k = 0; k < 3; k++) f.at(0, 0, 0, () => f.put('steel', chamfer(2.5, 0.22, 0.95, 0.07), 0, -0.72, 0).put('dark', chamfer(0.5, 0.5, 1.1, 0.1), 0, 1.36, 0), 0, 0, Math.PI + (k * Math.PI * 2) / 3); }, 0.8));
    part(spin, new THREE.SphereGeometry(0.3, 12, 8), EYE, 0, 0, 0.4);
    return { root, spin, flashes: [body], tint: body };
  }
  if (kind === 'seeker') {
    const { mats, flashes } = skins({ hull: ['#2a2c36', { metal: 0.6 }], trim: ['#8f1d28', { worn: 0.9 }], steel: ['#9aa0b0', { metal: 0.85 }] });
    wear(root, parts('flySeeker', (f) => {
      f.put('hull', ball(0.86, 20)).put('steel', turned([[0.86, -0.12], [0.98, -0.1], [0.98, 0.1], [0.86, 0.12]], 28), 0, 0, 0).put('steel', turned([[0.5, 0], [0.6, 0.02], [0.6, 0.2], [0.48, 0.26]], 22), 0, 0, 0.66, Math.PI / 2);
      for (let i = 0; i < 4; i++) f.at(0, 0, 0, () => f.put('trim', plate([[0.35, -0.2], [0.75, -0.5], [1.15, -1.5], [0.8, -1.4], [0.3, -0.9]], 0.09, 0.03), 0, 0, 0, Math.PI / 2, 0, 0), 0, 0, Math.PI / 4 + (i * Math.PI) / 2);
    }, 0.9), mats);
    wear(spin, parts('flySeekerHorns', (f) => { for (let i = 0; i < 6; i++) f.at(0, 0, 0, () => f.put('steel', turned([[0, 0.8], [0.2, 0.8], [0.22, 0.92], [0.12, 1.1], [0, 1.6]], 8)).put('trim', chamfer(0.34, 0.16, 0.34, 0.05), 0, 0.92, 0), 0, 0, (i * Math.PI) / 3); }, 1), mats);
    const light = part(root, new THREE.SphereGeometry(0.45, 10, 8), GLOW('#ff3a3a'), 0, 0, 0.75);
    return { root, spin, flashes, pulse: [light] };
  }
  if (kind === 'carrier') {
    const { mats, flashes } = skins({ hull: ['#727888', { metal: 0.5 }], dark: ['#2a2d38', { metal: 0.6 }], trim: ['#b0222e', { worn: 0.9 }], steel: ['#9aa0b0', { metal: 0.85 }] });
    // Its body: long and flat, nose toward you (+z), plated, a bridge on its back
    wear(root, parts('flyCarrier', (f) => {
      f.put('dark', chamfer(4, 1.5, 9.4, 0.3), 0, 0, 0).put('dark', chamfer(3.4, 1.1, 3.4, 0.3, { tx: 0.5, tz: 0.9 }), 0, 0.0, 5.9, Math.PI / 2, 0, 0);
      for (let i = 0; i < 5; i++) for (const e of [-1, 1]) f.put(i === 3 && e > 0 ? 'trim' : 'hull', chamfer(2.1, 0.36, 1.7, 0.1), e * 1.12, 0.84, -3.7 + i * 1.84).put('hull', chamfer(0.36, 1.2, 1.66, 0.1), e * 2.16, 0, -3.7 + i * 1.84);
      f.twice(() => {
        f.put('hull', plate([[0, 0], [1.9, -0.4], [0.5, -3.2], [0, -3.4]].map(([x, y]) => [x, -y] as const).reverse(), 0.3, 0.08), 0.1, 0.55, 4.4, Math.PI / 2 - 0.12, 0, 0);
        f.put('hull', plate([[1.9, 1.6], [5, -1.0], [5.1, -3.4], [1.9, -3.2]], 0.34, 0.1), 0, -0.1, 0, Math.PI / 2, 0, -0.03).put('trim', plate([[4.1, -0.2], [5.1, -1.05], [5.2, -3.5], [4.4, -3.4]], 0.4, 0.1), 0, -0.1, 0, Math.PI / 2, 0, -0.03);
        f.put('steel', turned([[0, -2.6], [0.66, -2.6], [0.95, -2], [1.0, 1], [0.8, 1.9], [0.55, 1.9], [0.45, 1.4], [0, 1.4]], 22), 4.4, -0.3, -2.2, Math.PI / 2).put('dark', turned([[1.0, -0.2], [1.1, -0.14], [1.1, 0.14], [1.0, 0.2]], 22), 4.4, -0.3, -1.8, Math.PI / 2);
        f.put('steel', rod(0.14, 2.4, 10), 1.5, -0.7, 4.8, Math.PI / 2).put('dark', chamfer(0.7, 0.6, 1.2, 0.12), 1.5, -0.8, 3.6);
        for (let k = 0; k < 3; k++) f.put('dark', chamfer(0.1, 0.1, 2.6, 0.03), 2.9 + k * 0.3, 0.12, -1.8);
      });
      f.put('hull', chamfer(2, 1.1, 3, 0.25, { tx: 0.8, tz: 0.75 }), 0, 1.45, -1.7).put('dark', chamfer(1.2, 0.5, 1.6, 0.12), 0, 2.2, -2).put('steel', rod(0.05, 1.6, 6), 0.4, 3, -2.3).put('steel', turned([[0, 0], [0.5, 0.1], [0.7, 0.35], [0, 0.12]], 16), -0.4, 2.5, -2, 0.5);
      f.put('dark', chamfer(3.1, 1.3, 0.5, 0.15), 0, -0.55, 4.5);
    }, 0.35), mats);
    part(root, new THREE.BoxGeometry(1.5, 0.26, 0.2), GLOW('#ffd060'), 0, 1.55, -0.28);
    for (const sx of [-1, 1]) {
      part(root, new THREE.CylinderGeometry(0.56, 0.56, 0.2, 14).rotateX(Math.PI / 2), ENGINE_BLUE, sx * 4.4, -0.3, -4.75);
      part(root, new THREE.BoxGeometry(0.16, 0.08, 7), GLOW('#ff3a5a'), sx * 2.36, 0.5, 0);
    }
    // Its hangar: a lit mouth under its nose, where the darts come out
    const bay = part(root, new THREE.BoxGeometry(2.6, 0.9, 0.2), GLOW('#ffb040'), 0, -0.5, 4.75);
    part(root, new THREE.SphereGeometry(0.4, 8, 6), EYE, 0, 0.3, 7.4);
    // Its engines' long flames (they pulse)
    const flames = [-1, 1].map((sx) => part(root, new THREE.ConeGeometry(0.55, 3, 10).rotateX(-Math.PI / 2).translate(0, 0, -1.5), ENGINE_BLUE, sx * 4.4, -0.3, -4.7));
    // Running lights on its wingtips, and it's big: half as big again
    for (const sx of [-1, 1]) part(root, new THREE.SphereGeometry(0.35, 8, 6), GLOW(sx < 0 ? '#ff3a5a' : '#5ef0c8'), sx * 5.4, 0.1, -2);
    root.scale.setScalar(1.5);
    return { root, spin, flashes, pulse: [bay, ...flames] };
  }
  if (kind === 'kite') {
    const { mats, flashes } = skins({ amber: ['#d8901c', { worn: 0.8 }], dark: ['#262832', { metal: 0.6 }], steel: ['#9aa0b0', { metal: 0.85 }] });
    wear(root, parts('flyKite', (f) => {
      f.put('dark', new THREE.OctahedronGeometry(1.05).scale(1, 1.4, 0.66));
      for (const z of [-1, 1]) for (const x of [-1, 1]) for (const y of [-1, 1]) f.put('amber', slabFace(x, y, z));
      f.put('steel', turned([[0.3, 0], [0.5, 0], [0.54, 0.14], [0.42, 0.34], [0.32, 0.34]], 24), 0, 0, 0.5, Math.PI / 2);
      for (const y of [-1, 1]) f.put('steel', chamfer(0.3, 0.5, 0.3, 0.07), 0, y * 1.62, 0);
      for (const x of [-1, 1]) f.put('steel', chamfer(0.4, 0.26, 0.3, 0.07), x * 1.22, 0, 0).put('steel', rod(0.06, 1.1, 8), x * 0.62, -0.5, 0.62, Math.PI / 2);
    }, 0.8), mats);
    part(root, new THREE.SphereGeometry(0.33, 14, 10), EYE, 0, 0, 0.72);
    const halo = part(root, new THREE.RingGeometry(1.5, 1.7, 24), GLOW('#ffb22a'));
    wear(spin, parts('flyKiteFrame', (f) => { for (let i = 0; i < 4; i++) f.at(0, 0, 0, () => f.put('dark', chamfer(3.6, 0.2, 0.34, 0.06), 0, 1.7, 0).put('amber', chamfer(1.1, 0.28, 0.4, 0.07), 0, 1.72, 0).put('steel', chamfer(0.5, 0.5, 0.46, 0.1), 1.72, 1.72, 0).put('eye', new THREE.BoxGeometry(0.7, 0.05, 0.42), 1.0, 1.7, 0), 0, 0, (i * Math.PI) / 2); }, 0.8), mats);
    return { root, spin, flashes, pulse: [halo] };
  }
  if (kind === 'spinner') {
    const { mats, flashes } = skins({ white: ['#c8ccd6', { metal: 0.6, rough: 0.6 }], dark: ['#23252f', { metal: 0.6 }], steel: ['#9aa0b0', { metal: 0.85 }] });
    wear(root, parts('flySpinnerHub', (f) => { f.put('dark', turned([[0.5, -0.4], [0.8, -0.34], [0.9, 0], [0.8, 0.34], [0.5, 0.4], [0.46, 0.2], [0.46, -0.2]], 28), 0, 0, 0, Math.PI / 2); for (let i = 0; i < 12; i++) f.at(0, 0, 0, () => f.put('steel', chamfer(0.14, 0.1, 0.5, 0.03), 0, 0.9, 0), 0, 0, (i * Math.PI) / 6); }, 1), mats);
    part(root, new THREE.SphereGeometry(0.44, 14, 10), EYE);
    const edge = GLOW('#ff3a5a');
    for (let i = 0; i < 3; i++) {
      const b = new THREE.Group();
      b.rotation.z = (i * Math.PI * 2) / 3;
      wear(b, parts('flySpinnerBlade', (f) => f.put('white', plate([[-0.22, 0.7], [0.24, 0.7], [0.5, 1.4], [0.46, 2.3], [0.1, 2.75], [-0.1, 2.0], [-0.3, 1.4]], 0.14, 0.05), 0, 0, 0, 0, 0.3, 0).put('steel', chamfer(0.5, 0.5, 0.4, 0.1), 0, 0.92, 0).put('dark', plate([[-0.1, 1.1], [0.14, 1.1], [0.2, 1.9], [0, 2.1]], 0.2, 0.03), 0, 0, 0, 0, 0.3, 0), 0.9), mats);
      const e = part(b, new THREE.BoxGeometry(0.06, 1.3, 0.12).translate(0.46, 1.75, 0), edge);
      e.rotation.y = 0.3;
      spin.add(b);
    }
    return { root, spin, flashes };
  }
  if (kind === 'pylon') {
    const { mats, flashes } = skins({ hull: ['#343844', { metal: 0.6 }], trim: ['#b0222e', { worn: 0.9 }], steel: ['#9aa0b0', { metal: 0.85 }] });
    wear(root, parts('flyPylonFoot', (f) => { f.put('steel', turned([[0, -1.2], [1.9, -1.2], [1.9, -0.9], [1.6, -0.7], [1.5, -0.2], [0, -0.2]], 28)).put('hull', turned([[1.2, -0.2], [1.36, -0.16], [1.36, 0.02], [1.2, 0.06]], 28)); f.round(12, () => f.put('hull', chamfer(0.36, 0.5, 0.4, 0.08), 0, -0.62, -1.62)); }, 0.7), mats);
    wear(spin, parts('flyPylonGun', (f) => {
      f.put('hull', turned([[0, -0.1], [1.05, -0.1], [1.12, 0.1], [0.9, 0.7], [0.5, 0.95], [0, 1.0]], 24)).put('trim', chamfer(1.3, 0.3, 0.7, 0.1, { tz: 0.6 }), 0, 0.9, 0.3, 0.3).put('steel', turned([[0.24, 0], [0.4, 0], [0.42, 0.2], [0.26, 0.24]], 18), 0, 0.5, 0.72, Math.PI / 2);
      f.twice(() => { f.put('steel', turned([[0, 0], [0.3, 0], [0.3, 0.7], [0.17, 0.8], [0.17, 2.2], [0.26, 2.24], [0.26, 2.7], [0.12, 2.7], [0.1, 2.4], [0, 2.4]], 14), 0.62, 0.2, 0.4, Math.PI / 2).put('hull', chamfer(0.5, 0.7, 1.4, 0.12), 0.98, 0.25, 0.1).put('trim', chamfer(0.1, 0.4, 0.9, 0.04), 1.26, 0.28, 0.1); });
      f.put('hull', chamfer(0.9, 0.7, 0.8, 0.14), 0, 0.3, -1.0);
    }, 0.8), mats);
    part(spin, new THREE.SphereGeometry(0.26, 12, 8), EYE, 0, 0.5, 0.88);
    return { root, spin, flashes };
  }
  if (kind === 'heart') {
    const { mats, flashes } = skins({ hull: ['#5a5f6c', { metal: 0.6 }], trim: ['#b0222e', { worn: 0.9 }], steel: ['#9aa0b0', { metal: 0.85 }] });
    // A yoke, from wall to wall above it; a cage that's still, a cage that turns, and the light in the middle
    wear(root, parts('shipHeart', (f) => {
      f.put('hull', chamfer(52, 2.4, 3, 0.5), 0, 9.4, 0).put('trim', chamfer(52, 0.5, 3.3, 0.1), 0, 9.4, 0).put('steel', rod(0.8, 4.2, 16), 0, 6.6, 0).put('steel', turned([[0, 0], [1.6, 0], [1.8, 0.5], [1.2, 1], [0, 1]], 24), 0, 4.4, 0);
      f.put('steel', turned([[4.3, -0.5], [4.9, -0.4], [5, 0], [4.9, 0.4], [4.3, 0.5]], 48), 0, 0, 0, Math.PI / 2);
      for (let i = 0; i < 8; i++) f.at(0, 0, 0, () => f.put('hull', chamfer(1.9, 1.1, 1.8, 0.25), 0, 4.8, 0).put('eye', new THREE.BoxGeometry(0.9, 0.16, 1.9), 0, 5.3, 0), 0, 0, (i * Math.PI) / 4);
      f.twice(() => { f.bar('steel', [4.6, 1.6, 0], [18, 8.6, 0], 0.34, 10); f.bar('hull', [3.4, 3.4, 0], [9, 8.6, 0], 0.26, 10); });
    }, 0.3), mats);
    wear(spin, parts('shipHeartCage', (f) => { for (let i = 0; i < 6; i++) f.at(0, 0, 0, () => f.put('steel', new THREE.TorusGeometry(3.7, 0.2, 8, 40, Math.PI), 0, 0, 0, 0, 0, Math.PI / 2).put('trim', chamfer(0.7, 1.3, 0.6, 0.15), 0, 0, 3.7), 0, (i * Math.PI) / 3); f.put('hull', turned([[0, 3.3], [1, 3.4], [1.1, 3.9], [0, 4.1]], 20)).put('hull', turned([[0, -4.1], [1.1, -3.9], [1, -3.4], [0, -3.3]], 20)); }, 0.5), mats);
    const core = part(root, new THREE.IcosahedronGeometry(2.2, 3), new THREE.MeshBasicMaterial({ color: '#ffc860' }));
    const glow = part(root, new THREE.SphereGeometry(3.2, 20, 14), GLOW('#ff7a20'));
    (glow.material as THREE.MeshBasicMaterial).opacity = 0.35;
    return { root, spin, flashes, pulse: [core, glow] };
  }
  // A panel of sky
  const sky = new THREE.MeshStandardMaterial({ map: skyTexture('day'), roughness: 0.9, emissive: '#ffffff', emissiveMap: skyTexture('day'), emissiveIntensity: 0.5, side: THREE.DoubleSide });
  part(spin, new THREE.BoxGeometry(6.4, 6.4, 0.4), sky);
  const rim = own(WHITE);
  part(spin, new THREE.BoxGeometry(6.8, 0.3, 0.5), rim, 0, 3.3, 0);
  part(spin, new THREE.BoxGeometry(6.8, 0.3, 0.5), rim, 0, -3.3, 0);
  return { root, spin, flashes: [rim] };
}

/** One of a kite's eight faces: a plate held off it a little (x, y, z: which). */
function slabFace(x: number, y: number, z: number): THREE.BufferGeometry {
  const a = new THREE.Vector3(x * 1.05, 0, 0), b = new THREE.Vector3(0, y * 1.47, 0), c = new THREE.Vector3(0, 0, z * 0.69), n = new THREE.Vector3().crossVectors(b.clone().sub(a), c.clone().sub(a)).normalize();
  if (n.dot(a) < 0) n.negate();
  const mid = a.clone().add(b).add(c).divideScalar(3), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), n), inv = q.clone().invert();
  const flat = [a, b, c].map((p) => p.clone().sub(mid).multiplyScalar(0.84).applyQuaternion(inv)), turn = (flat[1].x - flat[0].x) * (flat[2].y - flat[0].y) - (flat[1].y - flat[0].y) * (flat[2].x - flat[0].x);
  if (turn < 0) flat.reverse();
  return plate(flat.map((p) => [p.x, p.y] as const), 0.12, 0.04).applyQuaternion(q).translate(mid.x + n.x * 0.06, mid.y + n.y * 0.06, mid.z + n.z * 0.06);
}

const tmp = new THREE.Vector3();
const WHITE_C = new THREE.Color('#ffffff');

export class CraftMeshes {
  private readonly live = new Map<number, CraftModel & { kind: FlyerKind }>();
  private readonly pool = new Map<FlyerKind, CraftModel[]>();

  constructor(private readonly parent: THREE.Object3D) {}

  private readonly seen = new Set<number>();
  private readonly col = new THREE.Color();

  /** Builds one of every kind (put away), so none is built mid-flight. */
  warm(kinds: readonly FlyerKind[]): THREE.Object3D[] {
    return kinds.map((k) => {
      const m = build(k);
      const list = this.pool.get(k) ?? [];
      list.push(m);
      this.pool.set(k, list);
      return m.root;
    });
  }

  /** `ahead`: seconds since the sim's last step (each is drawn where it'll be by now). */
  sync(crafts: readonly Craft[], you: THREE.Vector3, time: number, dt: number, ahead = 0): void {
    const seen = this.seen;
    seen.clear();
    for (const c of crafts) {
      if (!c.alive) continue;
      seen.add(c.id);
      let m = this.live.get(c.id);
      if (!m) {
        const spare = this.pool.get(c.kind)?.pop();
        m = { ...(spare ?? build(c.kind)), kind: c.kind };
        this.parent.add(m.root);
        this.live.set(c.id, m);
      }
      m.root.position.set(c.pos.x + c.vel.x * ahead, c.pos.y + c.vel.y * ahead, c.pos.z + c.vel.z * ahead);
      if (m.tint) {
        // A strip's links run cyan to pink down the line; white when hit
        const k = (c.id % 8) / 7;
        m.tint.color.copy(this.col.setHSL(0.52 + k * 0.36, 1, 0.55));
        m.tint.emissive.copy(this.col).lerp(WHITE_C, c.flash);
      } else for (const f of m.flashes) f.emissive.setScalar(c.flash * 0.9);
      if (m.pulse) {
        const near = Math.max(0, 1 - Math.abs(c.pos.z - you.z) / 120);
        const k = c.kind === 'seeker' ? 0.75 + 0.35 * Math.sin(time * (8 + near * 22)) : 0.85 + 0.25 * Math.sin(time * 30 + c.seed);
        for (const p of m.pulse) p.scale.setScalar(k);
      }
      if (c.kind === 'dart') {
        // Nose along its way, banked into its turns
        tmp.set(c.pos.x + c.heading.x, c.pos.y + c.heading.y, c.pos.z + c.heading.z);
        m.root.lookAt(tmp);
        m.spin.rotation.z = Math.sin(time * 2.2 + c.seed) * 0.6;
      } else if (c.kind === 'kite') {
        m.root.lookAt(you);
        m.spin.rotation.z += dt * 3;
      } else if (c.kind === 'heart') {
        m.root.rotation.set(0, 0, 0);
        m.spin.rotation.set(time * 0.7, time * 1.1, 0);
      } else if (c.kind === 'spinner') {
        m.root.lookAt(you);
        m.spin.rotation.z += dt * 7;
      } else if (c.kind === 'strip') {
        // Pointing the way it's going, spinning about it
        tmp.set(m.root.position.x + c.heading.x, m.root.position.y + c.heading.y, m.root.position.z + c.heading.z);
        m.root.lookAt(tmp);
        m.spin.rotation.z = time * 4 + c.seed;
      } else if (c.kind === 'seeker') {
        m.root.lookAt(you);
        m.spin.rotation.z += dt * 5;
      } else if (c.kind === 'carrier') {
        // Nose to you, rolling gently
        tmp.set(m.root.position.x, m.root.position.y, m.root.position.z + 10);
        m.root.lookAt(tmp);
        m.root.rotateZ(Math.sin(time * 0.6 + c.seed) * 0.12);
      } else if (c.kind === 'pylon') {
        // Its gun follows you round
        m.spin.lookAt(you);
        m.spin.rotation.x = Math.min(0.5, m.spin.rotation.x);
      } else {
        m.spin.rotation.x += dt * 2.6;
        m.spin.rotation.y += dt * 1.1;
      }
    }
    for (const [id, m] of this.live) {
      if (seen.has(id)) continue;
      this.parent.remove(m.root);
      this.live.delete(id);
      const list = this.pool.get(m.kind) ?? [];
      list.push(m);
      this.pool.set(m.kind, list);
    }
  }

  clear(): void {
    this.sync([], new THREE.Vector3(), 0, 0);
  }
}

/** Your lasers' colour, by how hot your guns are. */
const GUN = ['#7dffd8', '#8fd0ff', '#ffd060'].map((c) => new THREE.Color(c));

/** Your lasers (mint streaks; hotter, blue, then gold and fatter), Ultra Blasts (orange stars, trailing), their shots (red beads). */
export class ShotMeshes {
  private readonly bolts: THREE.InstancedMesh;
  private readonly shots: THREE.InstancedMesh;
  private readonly turned: THREE.InstancedMesh;
  private readonly missiles: THREE.Mesh[] = [];
  private readonly missileGeo = new THREE.OctahedronGeometry(1.5);
  private readonly missileMat = new THREE.MeshBasicMaterial({ color: '#ffb040' });
  private readonly haloGeo = new THREE.SphereGeometry(2.6, 14, 10);
  private readonly haloMat = new THREE.MeshBasicMaterial({ color: '#ff8a20', transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, depthWrite: false });
  /** Its fireballs, hanging where they burst: a hot core and a wider glow. */
  private readonly fires: { core: THREE.Mesh; glow: THREE.Mesh; cm: THREE.MeshBasicMaterial; gm: THREE.MeshBasicMaterial }[] = [];
  private readonly fireGeo = new THREE.IcosahedronGeometry(1, 2);
  private readonly m = new THREE.Matrix4();
  private readonly q = new THREE.Quaternion();
  private readonly fwd = new THREE.Vector3(0, 0, 1);
  private readonly v = new THREE.Vector3();
  private readonly s = new THREE.Vector3();
  private readonly p = new THREE.Vector3();

  constructor(private readonly parent: THREE.Object3D) {
    const glow = (c: string) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false });
    this.bolts = new THREE.InstancedMesh(new THREE.BoxGeometry(0.22, 0.22, 4.5), glow('#ffffff'), 160);
    this.shots = new THREE.InstancedMesh(new THREE.SphereGeometry(0.55, 8, 6), glow('#ff4a6a'), 128);
    this.turned = new THREE.InstancedMesh(new THREE.SphereGeometry(0.55, 8, 6), glow('#9fffe8'), 64);
    for (const i of [this.bolts, this.shots, this.turned]) {
      i.frustumCulled = false;
      i.count = 0;
      parent.add(i);
    }
  }

  sync(sim: FlightSim, time: number, ahead = 0): void {
    let n = 0;
    for (const b of sim.bolts) {
      if (n >= 160) break;
      this.v.set(b.vel.x, b.vel.y, b.vel.z).normalize();
      this.q.setFromUnitVectors(this.fwd, this.v);
      this.m.compose(this.p.set(b.pos.x + b.vel.x * ahead, b.pos.y + b.vel.y * ahead, b.pos.z + b.vel.z * ahead), this.q, this.s.setScalar(b.gun > 2 ? 1.7 : b.gun > 1 ? 1.2 : 1));
      this.bolts.setColorAt(n, GUN[b.gun - 1]);
      this.bolts.setMatrixAt(n++, this.m);
    }
    this.bolts.count = n;
    this.bolts.instanceMatrix.needsUpdate = true;
    if (this.bolts.instanceColor) this.bolts.instanceColor.needsUpdate = true;
    let a = 0, t = 0;
    for (const s of sim.shots) {
      const pulse = 1 + Math.sin(time * 30 + s.pos.x) * 0.2;
      this.m.compose(this.p.set(s.pos.x + s.vel.x * ahead, s.pos.y + s.vel.y * ahead, s.pos.z + s.vel.z * ahead), this.q.identity(), this.s.setScalar(pulse));
      if (s.turned && t < 64) this.turned.setMatrixAt(t++, this.m);
      else if (!s.turned && a < 128) this.shots.setMatrixAt(a++, this.m);
    }
    this.shots.count = a;
    this.turned.count = t;
    this.shots.instanceMatrix.needsUpdate = true;
    this.turned.instanceMatrix.needsUpdate = true;
    while (this.missiles.length < sim.missiles.length) {
      const mesh = new THREE.Mesh(this.missileGeo, this.missileMat);
      mesh.add(new THREE.Mesh(this.haloGeo, this.haloMat));
      this.parent.add(mesh);
      this.missiles.push(mesh);
    }
    this.missiles.forEach((mesh, i) => {
      const ms = sim.missiles[i];
      mesh.visible = !!ms;
      if (!ms) return;
      mesh.position.set(ms.pos.x + ms.vel.x * ahead, ms.pos.y + ms.vel.y * ahead, ms.pos.z + ms.vel.z * ahead);
      mesh.rotation.set(time * 9, time * 7, 0);
      mesh.scale.setScalar(ms.small ? 0.45 : 1); // (a volley's: small)
      mesh.children[0].scale.setScalar(1 + Math.sin(time * 40) * 0.15);
    });
    // The fireballs: swelling out, then guttering, shrinking and fading as they go
    const B = GLIDER.blast;
    while (this.fires.length < sim.fireballs.length) {
      const cm = new THREE.MeshBasicMaterial({ color: '#ffe080', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
      const gm = new THREE.MeshBasicMaterial({ color: '#ff6a10', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
      const core = new THREE.Mesh(this.fireGeo, cm), glow = new THREE.Mesh(this.fireGeo, gm);
      this.parent.add(core, glow);
      this.fires.push({ core, glow, cm, gm });
    }
    this.fires.forEach((f, i) => {
      const fb = sim.fireballs[i];
      f.core.visible = f.glow.visible = !!fb;
      if (!fb) return;
      const k = fb.t / B.linger;
      const r = B.fire * (1 - 0.35 * k) * Math.min(1, 0.4 + fb.t * 6);
      const flick = 1 + Math.sin(time * 23 + i) * 0.06;
      f.glow.position.set(fb.pos.x, fb.pos.y, fb.pos.z);
      f.core.position.copy(f.glow.position);
      f.glow.scale.setScalar(r * flick);
      f.core.scale.setScalar(r * 0.55 * flick);
      f.glow.rotation.set(time * 0.7, time, 0);
      f.core.rotation.set(-time, time * 0.5, 0);
      f.gm.opacity = 0.42 * (1 - k);
      f.cm.opacity = 0.75 * (1 - k * k);
    });
  }
}
