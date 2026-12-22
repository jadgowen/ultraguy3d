// CULL's machines, built as machines: armour plate over a dark frame, joints that bend, pistons, hoses, optics behind
// glass, stencils (src/render/armour.ts has the bits). Each is a dozen things to draw, however many pieces it's made of.
//   DRONE: an armoured pod round one big optic, a brow over it, thrusters on its shoulders, twin barrels under its chin and
//     three slabs of armour going round it.
//   HOPPER: a crouched thing on two backward-kneed legs, a carapace, a visor with one red light going from side to side.
//   SENTRY: a gun on a tripod behind two splinter shields: four barrels, a belt of shells, a sensor mast.
//   RAMMER: a bull of a thing: a wedge of a ram, tusks, hunched shoulders with its engine behind them, four real legs.
//   WARDEN: a soldier in heavy plate behind a tower shield whose edge is lit; a shock maul in its other hand.
//   BOMBER: a gunship no longer than you are: two ducted fans, a chin turret, bay doors in its belly.
//   SPLITTER: a ball of armour in two halves, the furnace it runs on showing at the join (and in the cracks, hurt).
//   BURROWER: three cones of teeth on a drill head, segments behind, digging arms; and the ground it comes up through.
//   COLLECTOR: a ray (the fish): wide wings, a lit cell on its back, a claw.
//   MINE: a sea mine with its horns out and lights running round it.
//   HEAVY: three metres of siege armour: a cannon at its hip, fists like engine blocks, a reactor in its back.
//   EYE: a wall gun's optic, behind shutters.
// What each one tells you (an eye that glows before it fires, a shield that swings open, a core that vents) is all here too.
// All face -Z. Feet are where src/game/enemies.ts has their bodies end.
import * as THREE from 'three';
import { type Enemy, SPLITTER } from '../game/enemies';
import { type Forge, ball, ballPlate, bend, chamfer, drumPlate, flame, haze, hoop, hose, lamp, painted, parts, pipe, plate, plume, rod, step, turned, wear } from './armour';
import { type EnemyModel, blink, group, hollowModel } from './enemyModels';
import { beat, throb } from './calm';

/** Seconds since this one last moved (for what builds up: rolls, spins). */
function clock() {
  let last = -1;
  return (time: number) => { const dt = last < 0 ? 0 : Math.min(0.1, Math.max(0, time - last)); last = time; return dt; };
}
const Q = Math.PI / 2;
const WHITE = new THREE.Color('#ffffff');

/** An optic looking along -z: a stepped steel barrel, dark glass, and (slot `iris`) the light behind it. */
function optic(f: Forge, r: number, x: number, y: number, z: number, iris = 'iris'): void {
  f.at(x, y, z, () => {
    f.put('frame', turned([[r * 0.8, -r * 0.1], [r * 0.86, -r * 0.55], [r * 0.95, -r * 0.62], [r * 1.14, -r * 0.62], [r * 1.22, -r * 0.52], [r * 1.22, -r * 0.2], [r * 1.36, -r * 0.1], [r * 1.36, r * 0.5]], 28), 0, 0, 0, Q);
    f.put('steel', hoop(r * 1.05, r * 0.045, 28), 0, 0, -r * 0.63);
    for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2 + 0.3; f.put('steel', new THREE.CylinderGeometry(r * 0.06, r * 0.07, r * 0.08, 6), Math.cos(a) * r * 1.28, Math.sin(a) * r * 1.28, -r * 0.14, -Q); }
    f.put('glass', ball(r * 0.82, 20), 0, 0, 0, 0, 0, 0, [1, 1, 0.5]);
    f.put(iris, new THREE.RingGeometry(r * 0.3, r * 0.44, 24).rotateY(Math.PI), 0, 0, -r * 0.41);
    f.put(iris, new THREE.CircleGeometry(r * 0.17, 16).rotateY(Math.PI), 0, 0, -r * 0.425);
  });
}

// --- drone ---------------------------------------------------------------------------------------------------

export function droneModel(): EnemyModel {
  const shell = painted('#a8332a'), trim = painted('#cfc8b6', { worn: 0.8 }), iris = lamp('#ff6a30'), jet = flame('#6ad8ff', 0.8), tip = lamp('#ff3040');
  const root = new THREE.Group(), body = group(root);
  wear(body, parts('drone', (f) => {
    f.put('frame', ball(0.35, 18), 0, 0, 0.02, 0, 0, 0, [1, 0.92, 1.1]);
    f.twice(() => {
      // Its shell: over, under, round the cheeks, with the frame showing between
      f.put('shell', ballPlate(0.46, 0.42, 0.5, 4, 84, 12, 66, 0.06));
      f.put('shell', ballPlate(0.47, 0.42, 0.5, 90, 176, 6, 60, 0.05));
      f.put('trim', ballPlate(0.43, 0.41, 0.46, 34, 150, -58, -10, 0.05));
      f.put('shell', plate([[0, 0], [0.24, 0.03], [0.3, 0.1], [0.22, 0.19], [0, 0.17]], 0.05), 0.015, 0.2, -0.4, -0.5, -0.32, 0);
      // Shoulders: a strut out to a thruster in a cowl, a fin off it
      f.bar('frame', [0.3, 0.02, 0.05], [0.52, 0.02, 0.06], 0.06, 8);
      f.at(0.58, 0, 0.06, () => {
        f.put('shell', chamfer(0.17, 0.32, 0.3, 0.05, { tz: 0.75, sz: 0.04 }), 0, 0.05, 0);
        f.put('frame', pipe(0.085, 0.16, 0.025), 0, -0.15, 0);
        f.put('steel', chamfer(0.12, 0.07, 0.2, 0.02), 0, 0.14, -0.1);
        f.put('dark', new THREE.BoxGeometry(0.1, 0.07, 0.02), 0, 0.07, -0.152);
        f.put('shell', plate([[-0.1, -0.02], [0.16, 0.05], [0.22, 0.16], [0.05, 0.13]], 0.03), 0.1, 0.1, 0.12, 0, -Q * 0.72, 0);
        f.mark('bars', 0.09, 0.087, 0.03, 0, 0, -Q);
      });
      // Under its chin: a barrel each side, hoses back from them
      f.at(0.1, -0.3, -0.28, () => {
        f.put('frame', chamfer(0.1, 0.12, 0.26, 0.025), 0, 0, 0.06);
        f.put('steel', rod(0.026, 0.34, 10), 0, 0, -0.2, Q);
        f.put('frame', pipe(0.038, 0.09, 0.016, 12), 0, 0, -0.37, Q);
      });
      f.put('rubber', hose([[0.12, -0.3, -0.05], [0.24, -0.32, 0.08], [0.24, -0.16, 0.26], [0.12, -0.04, 0.36]], 0.02));
      f.bolts([[0.27, 0.3], [0.36, 0.16]], -0.36);
    });
    optic(f, 0.17, 0, 0.02, -0.42);
    // Behind: a grille, an exhaust, a mast with its light
    f.at(0, 0, 0.4, () => f.grille(0.3, 0.2, 5), 0, Math.PI, 0);
    f.put('frame', pipe(0.09, 0.14, 0.03), 0, -0.16, 0.42, -Q);
    f.put('steel', rod(0.01, 0.34, 5, 0.005), 0.13, 0.52, 0.16);
    f.put('steel', rod(0.008, 0.2, 5, 0.004), 0.09, 0.46, 0.2);
    f.put('tip', ball(0.022, 8), 0.13, 0.7, 0.16);
    f.mark('eye', 0.13, -0.2, 0.31, -0.3, 0.72, 0.45, 0);
    f.mark('seven', 0.1, 0.25, 0.3, -0.27, 0.7, -0.55, 0);
  }), { shell: shell.mat, trim: trim.mat, iris, tip });
  const jets = [-0.58, 0.58].map((x) => { const m = new THREE.Mesh(JET, jet); m.position.set(x, -0.2, 0.06); body.add(m); return m; });
  // Three slabs of armour, going round
  const ring = group(root);
  wear(ring, parts('droneRing', (f) => f.round(3, () => { f.put('shell', drumPlate(0.84, 0.84, -26, 26, -0.075, 0.075, 0.04, 0.02, 8)); f.put('frame', drumPlate(0.8, 0.8, -12, 12, -0.04, 0.04, 0.05, 0.01, 4)); f.mark('chev', 0.18, 0, 0, -0.845); })), { shell: shell.mat });
  return {
    root, flashMats: [shell, trim], noShadow: jets,
    animate(e, time, i, eye) {
      // Watch the player (models face -Z: look away from the eye and flip)
      root.lookAt(2 * e.pos.x - eye.x, 2 * e.pos.y - eye.y, 2 * e.pos.z - eye.z);
      ring.rotation.set(Math.sin(time * 1.3 + i) * 0.2, time * 1.4 + i, 0);
      const hot = e.telegraph > 0, strobe = beat(time, 20) % 2 === 1;
      iris.color.set(hot ? (strobe ? '#ffffff' : '#ff2060') : '#ff6a30').multiplyScalar(hot ? 2 : 1.1);
      body.position.z = hot ? 0.05 : 0;
      jets.forEach((j, k) => j.scale.set(1, 0.8 + Math.sin(time * 37 + k * 2 + i) * 0.25, 1));
      tip.color.set(blink(time, 1.2, 0.15, i * 0.3) ? '#ff3040' : '#401014');
    },
  };
}
const JET = plume(0.062, 0.01, 0.34);

// --- hopper --------------------------------------------------------------------------------------------------

const HOP = { hip: 0.02, thigh: 0.27, shin: 0.31, ground: -0.5 };
export function hopperModel(): EnemyModel {
  const shell = painted('#4d7a3a'), trim = painted('#2c4028'), eye = lamp('#ff3b3b'), glare = haze('#ff5040', 0.5), tip = lamp('#d0ff60');
  const root = new THREE.Group(), body = group(root, 0, 0.12, 0);
  wear(body, parts('hopper', (f) => {
    f.put('frame', chamfer(0.56, 0.36, 0.62, 0.08), 0, -0.02, 0.02);
    // The carapace: one big plate over its back, a brow, cheeks
    f.put('shell', chamfer(0.72, 0.2, 0.74, 0.07, { tx: 0.72, tz: 0.74, sz: 0.05 }), 0, 0.24, 0.06);
    f.put('shell', chamfer(0.7, 0.13, 0.2, 0.05, { tx: 0.9, tz: 0.5, sz: 0.06 }), 0, 0.16, -0.36, 0.3);
    f.put('trim', chamfer(0.52, 0.15, 0.16, 0.045, { tx: 1.1 }), 0, -0.15, -0.34, -0.25);
    f.put('glass', chamfer(0.6, 0.12, 0.1, 0.03), 0, 0.035, -0.36);
    f.twice(() => {
      f.put('shell', chamfer(0.1, 0.3, 0.52, 0.04, { tz: 0.8 }), 0.36, 0.03, 0, 0, 0, 0.12);
      f.put('steel', chamfer(0.03, 0.05, 0.24, 0.012), 0.42, 0.06, -0.02);
      f.put('trim', chamfer(0.13, 0.17, 0.12, 0.035), 0.29, -0.06, -0.33);
      f.put('steel', pipe(0.035, 0.05, 0.012, 10), 0.29, -0.06, -0.4, Q);
      f.put('steel', chamfer(0.1, 0.045, 0.16, 0.015), 0.2, 0.36, 0.12);
      // Exhausts
      f.put('frame', pipe(0.05, 0.2, 0.014, 12), 0.2, 0.08, 0.42, -Q - 0.35);
      f.put('rubber', hose([[0.24, -0.1, 0.3], [0.34, -0.2, 0.22], [0.32, -0.2, 0.05]], 0.022));
      f.bolts([[0.26, 0.21], [0.12, 0.23]], -0.44, 0.014);
    });
    f.at(0, 0.02, 0.35, () => f.grille(0.26, 0.2, 5), 0, Math.PI, 0);
    f.at(0, 0.35, 0.02, () => { f.put('trim', chamfer(0.2, 0.05, 0.34, 0.02)); f.mark('cull', 0.17, 0, 0.0265, 0, Q); });
    f.mark('nine', 0.13, -0.423, 0.09, 0.14, 0, Q, 0);
    f.put('steel', rod(0.009, 0.26, 5, 0.004), -0.24, 0.42, 0.28);
    f.put('tip', ball(0.02, 8), -0.24, 0.56, 0.28);
  }), { shell: shell.mat, trim: trim.mat, tip });
  const spot = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.035, 0.02), eye), streak = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.02).rotateY(Math.PI), glare);
  spot.position.set(0, 0.035, -0.413);
  streak.position.set(0, 0.035, -0.416);
  body.add(spot, streak);
  // Legs that fold: thigh, shin, a foot with claws
  const legs = [1, -1].map((s) => {
    const hip = group(body, s * 0.33, HOP.hip - 0.12, 0.06), knee = group(hip, 0, -HOP.thigh, 0), foot = group(knee, 0, -HOP.shin, 0);
    const mats = { shell: shell.mat, trim: trim.mat };
    wear(hip, parts('hopThigh', (f) => {
      f.put('steel', rod(0.085, 0.13, 16), 0, 0, 0, 0, 0, Q).put('frame', chamfer(0.09, 0.26, 0.12, 0.03), 0, -0.13, 0);
      f.put('shell', chamfer(0.13, 0.22, 0.17, 0.045, { tx: 1.15, tz: 1.25 }), 0, -0.11, 0.01);
      f.piston([0, -0.03, -0.085], [0, -0.25, -0.06], 0.022);
    }), mats);
    wear(knee, parts('hopShin', (f) => {
      f.put('steel', rod(0.055, 0.12, 14), 0, 0, 0, 0, 0, Q).put('frame', chamfer(0.065, 0.3, 0.075, 0.02), 0, -0.16, 0);
      f.put('trim', chamfer(0.1, 0.2, 0.09, 0.03, { tx: 1.2 }), 0, -0.13, 0.03);
      f.piston([0, -0.05, -0.06], [0, -0.27, -0.035], 0.018);
    }), mats);
    wear(foot, parts('hopFoot', (f) => {
      f.put('steel', rod(0.04, 0.12, 12), 0, 0, 0, 0, 0, Q);
      f.put('trim', chamfer(0.15, 0.06, 0.2, 0.022, { fx: 1.25, tz: 0.8 }), 0, -0.035, -0.05);
      for (const x of [-0.06, 0.06]) f.put('steel', chamfer(0.05, 0.05, 0.14, 0.018, { fy: 0.4, fx: 0.7 }), x, -0.045, -0.2);
      f.put('steel', chamfer(0.05, 0.05, 0.1, 0.018), 0, -0.045, 0.09);
    }), mats);
    return { hip, knee, foot };
  });
  const ck = clock();
  let crouch = 0.2, vy = 0;
  return {
    root, flashMats: [shell, trim], noShadow: [streak],
    animate(e, time, i) {
      const dt = ck(time);
      root.rotation.y = e.yaw;
      // Lands low, springs back up; in the air its legs trail, then reach for the ground
      const landed = e.grounded && vy < -1;
      vy = e.grounded ? 0 : e.vel.y;
      if (landed) crouch = 0.75;
      const ready = e.grounded && e.aware && e.timer < 0.25 ? 0.7 : 0.18 + Math.sin(time * 2.4 + i) * 0.04;
      crouch += (ready - crouch) * Math.min(1, dt * (ready > crouch ? 12 : 7));
      const drop = e.grounded ? crouch * 0.24 : 0;
      body.position.y = 0.12 - drop;
      body.rotation.x = e.grounded ? -crouch * 0.12 : Math.max(-0.35, Math.min(0.3, -e.vel.y * 0.035));
      legs.forEach((l, k) => {
        const reach = e.grounded ? HOP.ground + 0.07 - (HOP.hip - drop) : -0.4 - Math.max(-0.12, Math.min(0.14, e.vel.y * 0.02));
        bend(l.hip, l.knee, l.foot, reach, e.grounded ? 0.02 : 0.1 + Math.sin(time * 9 + k * 2) * 0.03, HOP.thigh, HOP.shin, -1, e.grounded ? -body.rotation.x : 0.5);
      });
      // Its light goes side to side; locked on, it holds the middle and burns brighter
      const scan = e.aware ? Math.sin(time * 9 + i) * 0.05 : Math.sin(time * 2.2 + i) * 0.22;
      spot.position.x = scan;
      streak.position.x = scan;
      eye.color.set(e.aware ? '#ff2a20' : '#b04040').multiplyScalar(e.aware ? 1.8 : 1);
      tip.color.set(blink(time, 0.9, 0.12, i * 0.2) ? '#d0ff60' : '#304010');
    },
  };
}

// --- sentry --------------------------------------------------------------------------------------------------

export function sentryModel(): EnemyModel {
  const shell = painted('#5d6670'), trim = painted('#8f7a4a'), lens = lamp('#203040'), ready = lamp('#40ff80'), flashMat = haze('#ffe080', 0);
  const root = new THREE.Group(), mats = { shell: shell.mat, trim: trim.mat, iris: lens, tip: ready };
  wear(root, parts('sentryBase', (f) => {
    f.round(3, () => {
      f.put('frame', chamfer(0.1, 0.1, 0.3, 0.025), 0, -0.2, -0.26, 0.28);
      f.put('shell', chamfer(0.13, 0.06, 0.24, 0.022, { fx: 0.8 }), 0, -0.14, -0.27, 0.28);
      f.put('steel', rod(0.05, 0.13, 12), 0, -0.23, -0.4, 0, 0, Q);
      f.bar('frame', [0, -0.23, -0.4], [0, -0.54, -0.52], 0.035);
      f.piston([0, -0.3, -0.18], [0, -0.44, -0.46], 0.022);
      f.put('steel', turned([[0, -0.58], [0.1, -0.58], [0.115, -0.565], [0.09, -0.53], [0.04, -0.5], [0, -0.5]], 14), 0, 0, -0.52);
    }, Math.PI / 6);
    f.put('frame', turned([[0, -0.36], [0.12, -0.36], [0.16, -0.3], [0.16, -0.14], [0.22, -0.08], [0.22, -0.02], [0, -0.02]], 20));
    f.put('steel', hoop(0.2, 0.018, 24), 0, -0.03, 0, Q);
    for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; f.put('steel', rod(0.012, 0.03, 6), Math.cos(a) * 0.18, -0.02, Math.sin(a) * 0.18); }
  }), mats);
  const body = group(root, 0, 0.13, 0);
  wear(body, parts('sentryGun', (f) => {
    f.put('frame', chamfer(0.34, 0.3, 0.52, 0.06), 0, 0.04, 0.06);
    f.put('shell', chamfer(0.42, 0.16, 0.56, 0.05, { tx: 0.7, tz: 0.8, sz: 0.04 }), 0, 0.22, 0.08);
    f.put('shell', chamfer(0.36, 0.14, 0.3, 0.04), 0, -0.1, 0.12);
    f.twice(() => {
      // Splinter shields, swept back
      f.at(0.36, 0.06, -0.12, () => {
        f.put('shell', plate([[-0.14, -0.26], [0.1, -0.2], [0.18, 0.02], [0.12, 0.3], [-0.14, 0.34]], 0.045, 0.016));
        f.put('trim', plate([[-0.1, -0.1], [0.08, -0.08], [0.12, 0.04], [0.08, 0.14], [-0.1, 0.14]], 0.03, 0.01), 0, 0.02, -0.03);
        f.bolts([[-0.1, -0.2], [-0.1, 0.28], [0.07, 0.24], [0.08, -0.15]], -0.027, 0.014);
        f.put('frame', chamfer(0.06, 0.1, 0.2, 0.02), -0.08, 0, 0.1);
      }, 0, -0.42, 0);
    });
    // The belt: a drum on its right, shells up into the breech
    f.put('trim', rod(0.15, 0.17, 20), 0.33, -0.08, 0.2, 0, 0, Q);
    f.put('steel', hoop(0.11, 0.012, 18), 0.42, -0.08, 0.2, 0, Q);
    for (let i = 0; i < 9; i++) { const a = -0.9 + i * 0.27; f.put('brass', rod(0.015, 0.1, 7, 0.007), 0.25, -0.08 + Math.cos(a) * 0.17, 0.2 - Math.sin(a) * 0.17 - 0.03, 0, 0, Q * 0.92); }
    // The mast
    f.put('frame', rod(0.022, 0.2, 8), -0.13, 0.36, 0.18).put('shell', chamfer(0.14, 0.09, 0.14, 0.025), -0.13, 0.47, 0.16);
    f.put('glass', chamfer(0.1, 0.045, 0.02, 0.008), -0.13, 0.47, 0.085).put('tip', ball(0.016, 8), -0.085, 0.53, 0.16);
    f.at(0, 0.05, 0.33, () => f.grille(0.24, 0.18, 5), 0, Math.PI, 0);
    f.mark('stripes', 0.3, 0, 0.19, -0.2, 0.62, 0, 0).mark('unit', 0.14, -0.36, 0.2, -0.17, 0, 0.42, 0);
  }), mats);
  const mount = group(body, 0, 0.04, -0.3);
  wear(mount, parts('sentryMount', (f) => {
    f.put('frame', turned([[0, -0.1], [0.15, -0.1], [0.17, -0.08], [0.17, 0.06], [0.2, 0.1], [0.2, 0.2], [0, 0.2]], 20), 0, 0, 0, Q);
    f.put('steel', hoop(0.16, 0.014, 22), 0, 0, -0.1);
    f.put('trim', chamfer(0.1, 0.05, 0.3, 0.018), 0, 0.18, -0.08);
  }), mats);
  const spin = group(mount, 0, 0, -0.12);
  wear(spin, parts('sentryBarrels', (f) => {
    for (let k = 0; k < 4; k++) { const a = (k / 4) * Math.PI * 2, x = Math.cos(a) * 0.08, y = Math.sin(a) * 0.08; f.put('steel', rod(0.027, 0.5, 10), x, y, -0.2, Q); f.put('frame', pipe(0.036, 0.09, 0.012, 12), x, y, -0.44, Q); }
    for (const z of [-0.06, -0.22, -0.37]) f.put('frame', turned([[0, -0.015], [0.118, -0.015], [0.125, -0.008], [0.125, 0.008], [0.118, 0.015], [0, 0.015]], 18), 0, 0, z, Q);
    f.put('iris', rod(0.03, 0.48, 8), 0, 0, -0.18, Q);
  }), mats);
  const muzzle = new THREE.Mesh(FLASH, flashMat);
  muzzle.position.z = -0.72;
  mount.add(muzzle);
  const ck = clock();
  let burst = 0, kick = 0, spinV = 0;
  return {
    root, flashMats: [shell, trim], noShadow: [muzzle],
    animate(e, time, i) {
      const dt = ck(time), winding = e.telegraph > 0, firing = (e.burst ?? 0) > 0;
      body.rotation.y = e.yaw;
      // Spins up as it winds, fast through the burst, winds down after
      spinV += ((firing ? 30 : winding ? 18 : 0) - spinV) * Math.min(1, dt * 4);
      spin.rotation.z += spinV * dt;
      if ((e.burst ?? 0) < burst) kick = 1; // a shot went
      burst = e.burst ?? 0;
      kick = Math.max(0, kick - dt * 9);
      mount.position.z = -0.3 + kick * 0.08;
      body.rotation.x = kick * 0.05;
      flashMat.opacity = kick * 0.9;
      muzzle.scale.setScalar(0.6 + kick * 0.6);
      muzzle.rotation.z = burst * 1.3;
      lens.color.set(winding || firing ? (beat(time, 20) % 2 ? '#ff2060' : '#ffffff') : '#ff5a30').multiplyScalar(winding || firing ? 2 : 0.45);
      ready.color.set(e.aware ? (blink(time, 0.4, 0.2) ? '#ff3030' : '#401010') : blink(time, 1.5, 0.15, i) ? '#40ff80' : '#103018');
    },
  };
}
const FLASH = new THREE.ConeGeometry(0.16, 0.4, 8, 1, true).rotateX(-Q);

// --- rammer --------------------------------------------------------------------------------------------------

const RAM = { thigh: 0.24, shin: 0.26, ground: -0.55 };
export function rammerModel(): EnemyModel {
  const shell = painted('#b55a1e'), trim = painted('#4a4038'), eye = lamp('#ff3b3b'), fumeMat = flame('#ff8030', 0.2), heat = lamp('#ff6a1f');
  const root = new THREE.Group(), body = group(root, 0, 0.02, 0), mats = { shell: shell.mat, trim: trim.mat, iris: eye, heat };
  wear(body, parts('rammer', (f) => {
    f.put('frame', chamfer(0.5, 0.42, 0.98, 0.09), 0, 0, 0.08);
    // Hunched shoulders, a spine of plates falling away behind them
    f.put('shell', chamfer(0.8, 0.34, 0.5, 0.1, { tx: 0.62, tz: 0.7, sz: 0.04 }), 0, 0.27, -0.16);
    f.put('shell', chamfer(0.64, 0.24, 0.34, 0.07, { tx: 0.66, tz: 0.7 }), 0, 0.2, 0.24, -0.14);
    f.put('shell', chamfer(0.5, 0.2, 0.28, 0.06, { tx: 0.62, tz: 0.7 }), 0, 0.11, 0.51, -0.3);
    for (const [y, z, s] of [[0.47, -0.2, 1], [0.44, 0, 0.9], [0.36, 0.2, 0.8]] as const) f.put('trim', chamfer(0.09, 0.12 * s, 0.17, 0.03, { tz: 0.4, sz: 0.06 }), 0, y, z);
    f.twice(() => {
      f.put('shell', ballPlate(0.24, 0.27, 0.3, 20, 160, -40, 70, 0.05), 0.3, 0.1, -0.24);
      f.put('trim', chamfer(0.1, 0.22, 0.42, 0.04, { tz: 0.75 }), 0.31, -0.03, 0.2);
      f.piston([0.26, -0.02, -0.34], [0.3, -0.12, -0.66], 0.045);
      f.piston([0.12, 0.2, -0.38], [0.14, 0.02, -0.66], 0.034);
      f.put('rubber', hose([[0.2, 0.12, 0.42], [0.34, 0.12, 0.44], [0.36, 0.0, 0.32], [0.28, -0.1, 0.12]], 0.028));
      // Stacks
      f.put('frame', pipe(0.06, 0.34, 0.016, 14), 0.2, 0.42, 0.34, Math.PI + 0.3);
      f.put('steel', hoop(0.062, 0.01, 14), 0.2, 0.54, 0.38, Q + 0.3);
      f.put('heat', new THREE.CylinderGeometry(0.04, 0.04, 0.02, 10), 0.2, 0.53, 0.375, 0.3);
      f.at(0.255, 0.02, 0.36, () => f.grille(0.26, 0.16, 4, 0, 0, 0, 'heat'), 0, -Q, 0);
    });
  }), mats);
  // Its head: a wedge of a ram, tusks either side, a slit behind it
  const head = group(body, 0, -0.04, -0.58);
  wear(head, parts('rammerHead', (f) => {
    f.put('trim', chamfer(0.5, 0.3, 0.28, 0.06, { tx: 0.8 }), 0, 0.12, 0.06);
    f.put('glass', chamfer(0.4, 0.07, 0.06, 0.02), 0, 0.225, -0.09).put('iris', new THREE.BoxGeometry(0.3, 0.022, 0.02), 0, 0.225, -0.125);
    f.put('shell', chamfer(0.5, 0.09, 0.26, 0.035, { tx: 0.8, fx: 0.8 }), 0, 0.31, -0.02, 0.2);
    f.twice(() => {
      f.at(0.01, 0, -0.12, () => {
        f.put('steel', plate([[0, -0.24], [0.42, -0.2], [0.5, -0.08], [0.48, 0.12], [0.36, 0.17], [0, 0.15]], 0.13, 0.03));
        f.put('steel', chamfer(0.44, 0.05, 0.06, 0.018), 0.22, 0.05, -0.08).put('steel', chamfer(0.42, 0.05, 0.06, 0.018), 0.21, -0.11, -0.08);
        f.mark('stripes', 0.42, 0.24, -0.03, -0.068);
        f.bolts([[0.43, 0.08], [0.43, -0.14], [0.06, 0.1], [0.06, -0.19]], -0.07, 0.022);
      }, 0, 0.42, 0);
      // A tusk, out and round to the front
      f.put('trim', turned([[0.05, -0.06], [0.085, -0.05], [0.09, 0.05], [0.06, 0.08], [0, 0.08]], 14), 0.4, 0.2, -0.02, 0, 0, -1.1);
      const P: [number, number, number][] = [[0.44, 0.22, -0.02], [0.6, 0.3, -0.06], [0.66, 0.36, -0.22], [0.58, 0.42, -0.42]];
      for (let i = 0; i < 3; i++) f.bar('bone', P[i], P[i + 1], [0.06, 0.05, 0.034][i], 10, [0.05, 0.034, 0.004][i]);
    });
  }), mats);
  const fumes = [-0.2, 0.2].map((x) => { const m = new THREE.Mesh(FUME, fumeMat); m.position.set(x, 0.57, 0.385); body.add(m); return m; });
  const legs = ([[0.33, -0.3], [-0.33, -0.3], [0.3, 0.36], [-0.3, 0.36]] as const).map(([x, z]) => {
    const hip = group(root, x, -0.12, z), knee = group(hip, 0, -RAM.thigh, 0), foot = group(knee, 0, -RAM.shin, 0);
    wear(hip, parts('ramThigh', (f) => {
      f.put('steel', rod(0.095, 0.16, 16), 0, 0, 0, 0, 0, Q).put('shell', chamfer(0.17, 0.26, 0.2, 0.05, { tx: 1.1, tz: 1.3 }), 0, -0.1, 0).put('frame', chamfer(0.11, 0.25, 0.12, 0.03), 0, -0.13, 0);
    }), mats);
    wear(knee, parts('ramShin', (f) => {
      f.put('steel', rod(0.06, 0.15, 14), 0, 0, 0, 0, 0, Q).put('frame', chamfer(0.09, 0.26, 0.1, 0.025), 0, -0.13, 0).put('trim', chamfer(0.13, 0.17, 0.08, 0.03), 0, -0.11, -0.055);
      f.piston([0, -0.03, 0.07], [0, -0.22, 0.05], 0.02);
    }), mats);
    wear(foot, parts('ramFoot', (f) => { f.put('steel', rod(0.045, 0.13, 12), 0, 0, 0, 0, 0, Q).put('steel', chamfer(0.19, 0.075, 0.23, 0.03, { tx: 0.75, tz: 0.75, sz: 0.02 }), 0, -0.03, -0.03); for (const q of [-0.055, 0.055]) f.put('frame', chamfer(0.075, 0.05, 0.08, 0.02, { fy: 0.5 }), q, -0.042, -0.16); }), mats);
    return { hip, knee, foot, way: (z < 0 ? 1 : -1) as 1 | -1 };
  });
  const ck = clock();
  let gait = 0, low = 0;
  return {
    root, flashMats: [shell, trim], noShadow: fumes,
    animate(e, time, i) {
      const dt = ck(time), st = e.state ?? 'idle', speed = Math.hypot(e.vel.x, e.vel.z), dash = st === 'charge';
      root.rotation.y = e.yaw;
      // Wind-up: rocks back, one foot scraping; charging: head down, flat out; stunned: swaying, its light out
      low += ((st === 'wind' ? 0.07 : dash ? 0.05 : st === 'stunned' ? 0.1 : 0) - low) * Math.min(1, dt * 10);
      gait += dt * (dash ? 24 : speed > 0.1 ? 8 : 0);
      const go = dash ? 1 : speed > 0.1 ? 0.6 : 0;
      body.position.y = 0.02 - low + Math.abs(Math.sin(gait)) * (dash ? 0.05 : 0.015) * (go ? 1 : 0) + Math.sin(time * 2 + i) * 0.006;
      body.rotation.x = st === 'wind' ? 0.1 + Math.sin(time * 30) * 0.02 : dash ? -0.1 : 0;
      body.rotation.z = st === 'stunned' ? Math.sin(time * 9) * 0.1 : 0;
      head.rotation.x = st === 'wind' ? -0.25 : dash ? -0.12 : st === 'stunned' ? -0.4 + Math.sin(time * 7) * 0.08 : Math.sin(time * 1.7 + i) * 0.05;
      eye.color.set(st === 'stunned' ? (blink(time, 0.5, 0.1) ? '#ff3b3b' : '#202020') : st === 'wind' ? '#ffffff' : '#ff3b3b').multiplyScalar(st === 'stunned' ? 1 : 1.8);
      legs.forEach((l, k) => {
        const ph = gait + (k === 0 || k === 3 ? 0 : Math.PI), q = step(ph, 0.17 * go, 0.12 * go);
        const paw = st === 'wind' && k === 0 ? Math.max(0, Math.sin(time * 14)) : 0;
        bend(l.hip, l.knee, l.foot, RAM.ground + 0.07 + 0.12 + q.y + paw * 0.08, q.z + (paw ? Math.cos(time * 14) * 0.12 : 0), RAM.thigh, RAM.shin, l.way);
      });
      const hot = st === 'wind' ? 1 : dash ? 0.7 : 0.12;
      heat.color.set(st === 'stunned' ? '#2a1208' : '#ff6a1f').multiplyScalar(0.35 + hot * 1.6);
      fumeMat.opacity = hot * (0.5 + Math.sin(time * 40 + i) * 0.25);
      for (const f of fumes) f.scale.set(1, 0.2 + hot * (1 + Math.sin(time * 25 + f.position.x * 9) * 0.3), 1);
    },
  };
}
const FUME = plume(0.05, 0.02, 0.6).rotateX(Math.PI);

// --- warden --------------------------------------------------------------------------------------------------

const WAR = { hip: -0.08, thigh: 0.32, shin: 0.31, ground: -0.75 };
export function wardenModel(): EnemyModel {
  const shell = painted('#33456b'), trim = painted('#8b93a0', { metal: 0.5 }), edge = lamp('#40e8ff'), eye = lamp('#40e8ff'), core = lamp('#ff3040'), rod2 = lamp('#40e8ff'), field = haze('#40c8ff', 0.12);
  const root = new THREE.Group(), body = group(root), mats = { shell: shell.mat, trim: trim.mat, iris: eye, edge, core, tip: rod2 };
  wear(body, parts('wardenHips', (f) => {
    f.put('frame', chamfer(0.34, 0.18, 0.26, 0.05), 0, -0.04, 0).put('shell', chamfer(0.2, 0.2, 0.09, 0.035, { tx: 1.3 }), 0, -0.07, -0.14).put('trim', chamfer(0.36, 0.06, 0.28, 0.02), 0, 0.06, 0);
    f.twice(() => f.put('shell', chamfer(0.09, 0.2, 0.24, 0.03, { tz: 0.8 }), 0.21, -0.05, 0, 0, 0, 0.2));
  }), mats);
  const torso = group(body, 0, 0.12, 0);
  wear(torso, parts('wardenTorso', (f) => {
    f.put('frame', chamfer(0.3, 0.2, 0.22, 0.05), 0, 0.02, 0);
    f.put('frame', chamfer(0.46, 0.34, 0.34, 0.07), 0, 0.24, 0.02);
    // The breastplate: two halves, with the core between them
    f.twice(() => {
      f.put('shell', plate([[0.075, -0.05], [0.2, -0.1], [0.32, 0.06], [0.31, 0.24], [0.2, 0.3], [0.09, 0.26], [0.13, 0.12]], 0.1, 0.028), 0, 0.17, -0.18, 0.08, -0.22, 0);
      f.put('trim', chamfer(0.13, 0.05, 0.1, 0.018), 0.09, 0.0, -0.13).put('trim', chamfer(0.11, 0.05, 0.1, 0.018), 0.08, -0.06, -0.12);
      // Pauldrons, two deep
      f.at(0.42, 0.36, 0.01, () => {
        f.put('shell', chamfer(0.24, 0.2, 0.38, 0.055, { tx: 0.6, tz: 0.72, sx: -0.03 }), 0, 0.03, 0);
        f.put('trim', chamfer(0.12, 0.16, 0.42, 0.035, { tz: 0.8 }), 0.09, -0.07, 0, 0, 0, 0.16);
        f.put('frame', chamfer(0.05, 0.05, 0.24, 0.015), 0.04, 0.14, 0);
        f.mark('seven', 0.13, 0.166, -0.05, 0, 0, -Q, 0);
      }, 0, 0, -0.14);
      // The pack: tanks and vents
      f.put('steel', rod(0.06, 0.32, 14), 0.1, 0.24, 0.27).put('frame', hoop(0.062, 0.01, 14), 0.1, 0.32, 0.27, Q).put('frame', hoop(0.062, 0.01, 14), 0.1, 0.17, 0.27, Q);
      f.put('rubber', hose([[0.1, 0.08, 0.27], [0.16, 0.0, 0.24], [0.2, 0.04, 0.12]], 0.018));
    });
    f.put('shell', chamfer(0.34, 0.2, 0.12, 0.045, { tx: 0.8 }), 0, 0.36, 0.2, -0.12);
    f.put('frame', turned([[0.05, 0], [0.085, 0], [0.095, -0.02], [0.095, -0.05], [0.075, -0.06], [0.05, -0.05]], 18), 0, 0.235, -0.2, -Q);
    f.put('trim', turned([[0.1, 0.4], [0.17, 0.4], [0.19, 0.43], [0.16, 0.49], [0.12, 0.49]], 18));
    f.mark('unit', 0.14, 0, 0.38, 0.265, 0, Math.PI, 0);
  }), mats);
  const coreMesh = new THREE.Mesh(new THREE.SphereGeometry(0.06, 14, 10), core);
  coreMesh.position.set(0, 0.235, -0.2);
  torso.add(coreMesh);
  const head = group(torso, 0, 0.53, -0.02);
  wear(head, parts('wardenHead', (f) => {
    f.put('frame', chamfer(0.17, 0.2, 0.2, 0.05), 0, 0.02, 0);
    f.put('shell', chamfer(0.24, 0.16, 0.28, 0.06, { tx: 0.66, tz: 0.72, sz: 0.02 }), 0, 0.13, 0);
    f.put('glass', chamfer(0.2, 0.055, 0.06, 0.018), 0, 0.04, -0.11).put('iris', new THREE.BoxGeometry(0.15, 0.016, 0.01), 0, 0.042, -0.143);
    f.twice(() => f.put('shell', plate([[0.02, -0.12], [0.1, -0.06], [0.125, 0.06], [0.1, 0.09], [0.075, 0.01], [0.02, -0.03]], 0.09, 0.018), 0, 0, -0.1, 0, -0.3, 0).put('steel', rod(0.035, 0.03, 12), 0.12, 0.05, 0.02, 0, 0, Q));
    f.put('trim', chamfer(0.04, 0.07, 0.26, 0.014, { tz: 0.6, sz: 0.03 }), 0, 0.215, 0.01);
  }), mats);
  // Arms: the maul's (its right), the shield's
  const arm = (x: number) => { const sh = group(torso, x, 0.28, 0); wear(sh, parts('wardenArm', (f) => { f.put('steel', ball(0.085, 12)).put('frame', chamfer(0.1, 0.26, 0.11, 0.03), 0, -0.13, 0).put('shell', chamfer(0.13, 0.16, 0.14, 0.04), 0, -0.16, 0); }), mats); const fore = group(sh, 0, -0.27, 0); wear(fore, parts('wardenFore', (f) => { f.put('steel', rod(0.055, 0.13, 12), 0, 0, 0, 0, 0, Q).put('frame', chamfer(0.09, 0.24, 0.09, 0.025), 0, -0.12, 0).put('shell', chamfer(0.15, 0.19, 0.15, 0.045, { tx: 1.15, tz: 1.15 }), 0, -0.12, 0).put('frame', chamfer(0.11, 0.1, 0.12, 0.03), 0, -0.27, 0); f.piston([0.05, 0.02, 0.07], [0.03, -0.2, 0.05], 0.018); }), mats); return { sh, fore }; };
  const right = arm(0.4), left = arm(-0.4);
  const club = group(right.fore, 0, -0.27, 0);
  wear(club, parts('wardenMaul', (f) => {
    f.put('rubber', rod(0.026, 0.3, 10), 0, 0, 0, Q).put('steel', rod(0.022, 0.4, 10), 0, 0, -0.3, Q);
    f.at(0, 0, -0.52, () => { f.put('frame', chamfer(0.12, 0.12, 0.24, 0.03)); for (let i = 0; i < 4; i++) f.at(0, 0, 0, () => { f.put('trim', chamfer(0.05, 0.07, 0.2, 0.018, { tx: 0.5, tz: 0.7 }), 0, 0.085, 0); f.put('tip', new THREE.BoxGeometry(0.012, 0.012, 0.22), 0.055, 0.055, 0); }, 0, 0, (i * Math.PI) / 2); });
    f.put('tip', ball(0.03, 10), 0, 0, -0.65);
  }), mats);
  // The shield: a tower of plate, a slit to see by, its edge lit
  const shield = group(body, 0, 0, -0.52);
  wear(shield, parts('wardenShield', (f) => {
    const R = 1.05, panel = (a0: number, a1: number, y0: number, y1: number, slot: string, out = 0, th = 0.05) => f.at(0, 0, R, () => f.put(slot, drumPlate(R + out, R + out, a0, a1, y0, y1, th, 0.02, 8, 1)));
    panel(-27, 27, -0.68, 0.7, 'frame', -0.03, 0.03);
    f.twice(() => { panel(1, 26.5, -0.66, -0.16, 'shell'); panel(1, 26.5, -0.13, 0.4, 'shell'); panel(12, 26.5, 0.43, 0.68, 'shell'); panel(18, 28.5, -0.3, 0.3, 'trim', 0.03, 0.04); f.at(0, 0, R, () => { f.put('edge', drumPlate(R + 0.015, R + 0.015, 27.2, 28.4, -0.66, 0.68, 0.05, 0.004, 1, 1)); }); f.mark('chev', 0.3, 0.24, -0.42, -0.028, 0, -0.23, 0); });
    panel(-11, 11, 0.56, 0.68, 'shell'); panel(-11.5, 11.5, 0.45, 0.545, 'glass', -0.012, 0.02); panel(-10, 10, 0.44, 0.452, 'edge', 0.004, 0.02);
    f.at(0, 0, R, () => { f.put('edge', drumPlate(R + 0.012, R + 0.012, -27, 27, 0.69, 0.712, 0.045, 0.004, 10, 1)); f.put('edge', drumPlate(R + 0.012, R + 0.012, -27, 27, -0.7, -0.678, 0.045, 0.004, 10, 1)); });
    // The boss in its middle, bolts, the brace it's held by
    f.put('trim', turned([[0, -0.05], [0.09, -0.05], [0.13, -0.02], [0.15, 0.02], [0.15, 0.04]], 8), 0, 0.13, -0.01, Q).mark('eye', 0.13, 0, 0.13, -0.062);
    f.twice(() => f.bolts([[0.06, -0.6], [0.06, -0.2], [0.06, 0.34], [0.06, -0.09]], -0.01, 0.018));
    f.mark('warn', 0.26, -0.27, 0.03, 0.02, 0, 0.26, 0);
    f.put('frame', chamfer(0.08, 0.5, 0.06, 0.02), -0.1, 0.05, 0.07).put('frame', chamfer(0.36, 0.06, 0.06, 0.02), 0, 0.05, 0.09);
  }), mats);
  const glare = new THREE.Mesh(new THREE.CylinderGeometry(1.09, 1.09, 1.36, 14, 1, true, Math.PI - 0.47, 0.94).translate(0, 0.01, 1.05), field);
  shield.add(glare);
  const legs = [1, -1].map((s) => {
    const hip = group(body, s * 0.16, WAR.hip, 0), knee = group(hip, 0, -WAR.thigh, 0), foot = group(knee, 0, -WAR.shin, 0);
    wear(hip, parts('warThigh', (f) => { f.put('steel', ball(0.09, 12)).put('frame', chamfer(0.11, 0.3, 0.13, 0.03), 0, -0.15, 0).put('shell', chamfer(0.17, 0.24, 0.19, 0.05, { tx: 1.15, tz: 1.1 }), 0, -0.14, -0.01); }), mats);
    wear(knee, parts('warShin', (f) => { f.put('steel', rod(0.065, 0.15, 14), 0, 0, 0, 0, 0, Q).put('trim', chamfer(0.13, 0.12, 0.07, 0.03), 0, 0.01, -0.09).put('frame', chamfer(0.1, 0.28, 0.12, 0.03), 0, -0.15, 0).put('shell', chamfer(0.17, 0.23, 0.18, 0.05, { tx: 0.95 }), 0, -0.16, -0.01); f.piston([0, -0.02, 0.09], [0, -0.26, 0.06], 0.02); }), mats);
    wear(foot, parts('warFoot', (f) => { f.put('steel', rod(0.045, 0.12, 12), 0, 0, 0, 0, 0, Q).put('shell', chamfer(0.17, 0.08, 0.2, 0.03, { tx: 0.8 }), 0, -0.01, -0.04).put('rubber', chamfer(0.19, 0.04, 0.33, 0.015), 0, -0.05, -0.05).put('trim', chamfer(0.17, 0.05, 0.12, 0.02, { fy: 0.5 }), 0, -0.02, -0.16); }), mats);
    return { hip, knee, foot };
  });
  const ck = clock();
  let ph = 0, open = 0, lean = 0;
  return {
    root, flashMats: [shell, trim], noShadow: [glare],
    animate(e, time, i) {
      const dt = ck(time), st = e.state ?? 'idle', moving = Math.hypot(e.vel.x, e.vel.z) > 0.1, bash = st === 'bash';
      root.rotation.y = e.yaw;
      ph += dt * (bash ? 16 : moving ? 6.5 : 0);
      const sink = 0.04 + (moving ? Math.abs(Math.cos(ph)) * 0.025 : Math.sin(time * 1.8 + i) * 0.006) + (st === 'wind' ? 0.06 : 0);
      body.position.y = -sink;
      legs.forEach((l, k) => {
        const q = moving ? step(ph + k * Math.PI, 0.17, 0.1) : { y: 0, z: k ? 0.09 : -0.07 };
        bend(l.hip, l.knee, l.foot, WAR.ground + 0.07 - WAR.hip + sink + q.y, q.z, WAR.thigh, WAR.shin);
      });
      // The shield: braced; drawn back to wind up; thrust out in the bash; swung aside when it's open
      open += ((st === 'open' ? 1 : 0) - open) * Math.min(1, dt * 8);
      const z = (st === 'wind' ? -0.4 : bash ? -0.8 : -0.52) + open * 0.34;
      shield.position.z += (z - shield.position.z) * Math.min(1, dt * (bash ? 30 : 10));
      shield.position.x = -open * 0.6;
      shield.position.y = sink - open * 0.03;
      shield.rotation.set(0, open * 1.4, open * 0.16);
      lean += ((st === 'wind' ? 0.14 : bash ? -0.22 : -0.05 - open * 0.2) - lean) * Math.min(1, dt * 14);
      torso.rotation.x = lean;
      torso.rotation.y = open * 0.25;
      head.rotation.x = -lean * 0.7 + (st === 'open' ? Math.sin(time * 9) * 0.05 : 0);
      left.sh.rotation.set(0.75 + (bash ? 0.7 : 0) - open * 0.5, 0, 0.1 - open * 0.7);
      left.fore.rotation.x = 0.85 - (bash ? 0.7 : 0) - open * 0.6;
      right.sh.rotation.set(st === 'wind' ? -0.7 : moving ? Math.sin(ph) * 0.2 : 0.05, 0, 0.16);
      right.fore.rotation.x = st === 'wind' ? 1.5 : 0.9;
      club.rotation.x = -0.35;
      // Its edge pulses, cool; winding up it burns white; open, it's out, and the core's showing
      edge.color.set(st === 'open' ? '#122028' : st === 'wind' && blink(time, 0.1, 0.05) ? '#ffffff' : '#40e8ff').multiplyScalar(st === 'open' ? 1 : 1.2 + Math.sin(time * 4 + i) * 0.3);
      field.opacity = st === 'open' ? 0 : st === 'wind' ? 0.35 : 0.1 + Math.sin(time * 4 + i) * 0.03;
      core.color.set('#ff3040').multiplyScalar(0.7 + open * (1.8 + Math.sin(time * 14) * 0.7));
      coreMesh.scale.setScalar(1 + open * 0.35);
      eye.color.set(st === 'wind' || bash ? '#ffffff' : '#40e8ff').multiplyScalar(e.aware ? 1.8 : 0.9);
      rod2.color.set(blink(time, 0.3, 0.15, i) ? '#40e8ff' : '#a0f4ff').multiplyScalar(1.3);
    },
  };
}

// --- bomber --------------------------------------------------------------------------------------------------

export function bomberModel(): EnemyModel {
  const shell = painted('#5b6242'), trim = painted('#3a3f30'), eye = lamp('#ff5030'), jet = flame('#8ad8ff', 0.4), hot = lamp('#ff7a30'), bombLight = lamp('#ff3030');
  const root = new THREE.Group(), body = group(root), mats = { shell: shell.mat, trim: trim.mat, iris: eye, heat: hot };
  wear(body, parts('bomber', (f) => {
    f.put('frame', chamfer(0.34, 0.28, 1.05, 0.08), 0, 0, 0.02);
    // The nose: glass in a frame, under a brow
    f.put('shell', chamfer(0.44, 0.2, 0.5, 0.07, { fx: 0.5, fy: 0.62, tx: 0.7 }), 0, 0.1, -0.42);
    f.put('trim', chamfer(0.38, 0.14, 0.42, 0.05, { fx: 0.5, fy: 0.6 }), 0, -0.07, -0.42);
    f.put('shell', chamfer(0.5, 0.22, 0.5, 0.08, { tx: 0.62, tz: 0.8, sz: 0.04 }), 0, 0.13, 0.06);
    f.put('shell', chamfer(0.36, 0.2, 0.46, 0.06, { tx: 0.6, tz: 0.7, sz: 0.06 }), 0, 0.1, 0.46);
    f.put('trim', chamfer(0.1, 0.09, 0.56, 0.03, { tz: 0.6 }), 0, 0.28, 0.12);
    f.twice(() => {
      f.put('glass', plate([[0, 0], [0.16, 0], [0.13, 0.055], [0, 0.06]], 0.02, 0.006), 0.045, 0.1, -0.655, 0.35, -0.55, 0);
      // Wings: a stub, pods under it, out to the fan
      f.put('shell', plate([[0.18, -0.2], [0.62, -0.12], [0.62, 0.14], [0.18, 0.24]], 0.07, 0.02), 0, 0.05, 0, Q);
      f.bar('frame', [0.2, -0.04, 0.02], [0.6, 0.0, 0.02], 0.035);
      f.at(0.42, -0.08, 0, () => { f.put('trim', rod(0.055, 0.42, 14), 0, 0, 0, Q).put('steel', rod(0.02, 0.1, 8, 0.004), 0, 0, -0.25, Q + Math.PI).put('frame', pipe(0.05, 0.08, 0.015, 12), 0, 0, 0.23, Q); });
      f.at(0.86, 0.05, 0.02, () => {
        f.put('shell', turned([[0.262, 0.1], [0.262, -0.09], [0.275, -0.11], [0.3, -0.11], [0.325, -0.08], [0.335, 0.06], [0.31, 0.11], [0.28, 0.12], [0.262, 0.1]], 28));
        f.put('steel', hoop(0.336, 0.012, 28), 0, 0.0, 0, Q);
        f.put('frame', turned([[0, -0.1], [0.05, -0.08], [0.06, 0], [0.05, 0.07], [0, 0.09]], 14));
        f.round(4, () => f.put('frame', chamfer(0.022, 0.05, 0.22, 0.008), 0, -0.06, -0.155), 0.4);
        f.mark('step', 0.18, 0, 0.0, -0.34);
      });
      f.put('shell', plate([[0, 0], [0.3, 0.08], [0.32, 0.2], [0, 0.22]], 0.035, 0.012), 0.12, 0.1, 0.5, Q);
      f.put('shell', plate([[-0.14, 0], [0.12, 0], [0.2, 0.3], [0.08, 0.3]], 0.035, 0.012), 0.14, 0.16, 0.58, 0, Q, -0.3);
      f.put('frame', pipe(0.07, 0.16, 0.018, 14), 0.1, 0.02, 0.62, -Q).put('heat', new THREE.CircleGeometry(0.05, 14), 0.1, 0.02, 0.66);
      f.mark('unit', 0.16, 0.262, 0.02, 0.05, 0, -Q, 0);
    });
    // Its chin turret
    f.put('frame', ball(0.1, 14), 0, -0.17, -0.4);
    f.mark('eye', 0.16, 0, 0.245, 0.0, Q);
  }), mats);
  const chin = group(body, 0, -0.18, -0.4);
  wear(chin, parts('bomberChin', (f) => { optic(f, 0.055, 0, 0, -0.08); f.put('steel', rod(0.014, 0.22, 8), 0.085, -0.02, -0.12, Q).put('steel', rod(0.014, 0.22, 8), -0.085, -0.02, -0.12, Q); }), mats);
  const blades: THREE.Group[] = [], downs: THREE.Mesh[] = [];
  for (const s of [-1, 1]) {
    const b = group(body, s * 0.86, 0.05, 0.02);
    wear(b, parts('bomberBlades', (f) => f.round(5, () => f.put('steel', chamfer(0.055, 0.01, 0.2, 0.003), 0, 0.02, -0.15, 0, 0, 0.5))));
    blades.push(b);
    const d = new THREE.Mesh(WASH, jet);
    d.position.set(s * 0.86, -0.03, 0.02);
    body.add(d);
    downs.push(d);
    const nav = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 6), lamp(s < 0 ? '#ff3030' : '#30ff60'));
    nav.position.set(s * 1.2, 0.05, 0.02);
    body.add(nav);
  }
  // The bay: two doors that swing down, a bomb on its rack
  const bay = group(body, 0, -0.145, 0.12);
  wear(bay, parts('bomberBay', (f) => { f.put('dark', new THREE.BoxGeometry(0.26, 0.02, 0.44), 0, 0.02, 0); f.twice(() => f.put('trim', chamfer(0.05, 0.05, 0.48, 0.015), 0.155, 0, 0)); }), mats);
  const doors = [-1, 1].map((s) => { const h = group(bay, s * 0.13, -0.01, 0); wear(h, parts(`bomberDoor${s}`, (f) => { f.put('shell', chamfer(0.13, 0.02, 0.44, 0.006), -s * 0.065, 0, 0).mark('stripes', 0.4, -s * 0.065, -0.012, 0, -Q, Q, 0); }), mats); return h; });
  const bomb = group(bay, 0, 0.0, 0);
  wear(bomb, parts('bomberBomb', (f) => { f.put('trim', turned([[0, -0.2], [0.05, -0.18], [0.09, -0.1], [0.095, 0.06], [0.05, 0.18], [0, 0.2]], 16), 0, 0, 0, Q).put('steel', hoop(0.094, 0.01, 16), 0, 0, -0.04); f.round(1, () => { for (let i = 0; i < 4; i++) f.put('frame', chamfer(0.01, 0.2, 0.1, 0.003), 0, 0, 0.17, 0, 0, (i * Math.PI) / 4); }); }), mats);
  const bl = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 6), bombLight);
  bl.position.set(0, -0.085, -0.06);
  bomb.add(bl);
  const ck = clock();
  let bank = 0;
  return {
    root, flashMats: [shell, trim], noShadow: downs,
    animate(e, time, i, eyeAt) {
      const dt = ck(time);
      root.rotation.y = e.yaw;
      // Banks into turns (sideways speed relative to its heading), noses down a touch flying
      const fx = -Math.sin(e.yaw), fz = -Math.cos(e.yaw), side = e.vel.x * -fz + e.vel.z * fx, fwd = e.vel.x * fx + e.vel.z * fz;
      bank += (Math.max(-0.5, Math.min(0.5, -side * 0.12)) - bank) * Math.min(1, dt * 4);
      body.rotation.z = bank + Math.sin(time * 1.1 + i) * 0.04;
      body.rotation.x = -Math.min(0.25, fwd * 0.05);
      blades.forEach((b, k) => (b.rotation.y += dt * (28 + k * 3)));
      const down = Math.atan2(e.pos.y - eyeAt.y, Math.hypot(eyeAt.x - e.pos.x, eyeAt.z - e.pos.z));
      chin.rotation.x = Math.max(-1.3, Math.min(0.2, -down));
      // About to drop: the bay opens, the bomb shows, blinking
      const arming = e.telegraph > 0, want = arming ? 1.4 : 0;
      doors.forEach((d, k) => (d.rotation.z += ((k ? want : -want) - d.rotation.z) * Math.min(1, dt * 12)));
      bomb.visible = arming || e.timer < 0.4;
      bomb.position.y = arming ? -0.06 : 0.03;
      bombLight.color.set(blink(time, arming ? 0.12 : 0.6, arming ? 0.06 : 0.1) ? '#ff3030' : '#401010').multiplyScalar(1.6);
      eye.color.set(e.aware ? '#ff3020' : '#ffa030').multiplyScalar(1.5);
      jet.opacity = 0.2 + Math.sin(time * 31 + i) * 0.05;
      hot.color.set('#ff7a30').multiplyScalar(1 + Math.sin(time * 23 + i) * 0.2);
    },
  };
}
const WASH = plume(0.25, 0.1, 0.9, 20);

// --- splitter ------------------------------------------------------------------------------------------------

export function splitterModel(e: Enemy): EnemyModel {
  const small = !!e.small, r = small ? SPLITTER.small.radius : SPLITTER.radius;
  const shell = painted('#5a3a8c'), trim = painted('#30283e'), seam = lamp('#ff50d0'), eye = lamp('#ffe890'), mats = { shell: shell.mat, trim: trim.mat, heat: seam, iris: eye };
  const root = new THREE.Group(), roll = group(root), body = group(roll);
  // One half of it: armour in three rings and a cap, over a frame, with the furnace inside
  const half = (f: Forge) => {
    f.put('frame', new THREE.SphereGeometry(0.86, 20, 14, 0, Math.PI).rotateY(Q), 0.03, 0, 0);
    f.put('heat', new THREE.CylinderGeometry(0.8, 0.8, 0.03, 28).rotateZ(Q), 0.045, 0, 0);
    f.put('trim', turned([[0.8, 0.06], [0.9, 0.05], [0.985, 0.07], [0.99, 0.13], [0.93, 0.17]], 32), 0, 0, 0, 0, 0, -Q);
    f.at(0, 0, 0, () => {
      f.round(6, () => f.put('shell', slabRing(1.0, 14, 41, 27, 0.09)));
      f.round(5, () => f.put('shell', slabRing(0.985, 45, 68, 33, 0.09)), 0.3);
      f.put('trim', turned([[0, 1.02], [0.16, 0.99], [0.3, 0.95], [0.33, 0.9], [0.3, 0.84]], 10));
      f.put('steel', turned([[0, 1.05], [0.08, 1.05], [0.1, 1.02], [0.1, 0.98]], 8));
      f.round(6, () => f.put('heat', new THREE.BoxGeometry(0.03, 0.26, 0.03), 0, 0.44, -0.79, 1.05), Math.PI / 6);
      f.round(12, () => f.put('steel', new THREE.CylinderGeometry(0.02, 0.025, 0.03, 6), 0, 0.19, -0.965, -Q), 0.13);
    }, 0, 0, -Q);
    f.mark('eye', 0.24, 0.55, 0.62, -0.62, 0.72, -0.62, 0);
    // Its optic, ahead
    f.at(0.36, 0.2, -0.82, () => optic(f, 0.15, 0, 0, -0.03), 0.18, -0.36, 0);
  };
  if (small) {
    // A piece: one half of it, the cut end behind
    const b = group(body);
    b.rotation.y = Q;
    b.scale.setScalar(r);
    wear(b, parts('splitPiece', (f) => {
      f.put('frame', new THREE.SphereGeometry(0.86, 20, 14, 0, Math.PI).rotateY(Q), 0.0, 0, 0);
      f.put('heat', new THREE.CylinderGeometry(0.8, 0.8, 0.03, 28).rotateZ(Q), 0.0, 0, 0);
      f.put('trim', turned([[0.8, 0], [0.9, -0.02], [0.99, 0.02], [0.99, 0.13], [0.93, 0.17]], 32), 0, 0, 0, 0, 0, -Q);
      f.at(0, 0, 0, () => { f.round(6, () => f.put('shell', slabRing(1.0, 14, 41, 27, 0.09))); f.round(5, () => f.put('shell', slabRing(0.985, 45, 66, 33, 0.09)), 0.3); f.round(8, () => f.put('steel', chamfer(0.05, 0.16, 0.05, 0.015), 0, -0.06, -0.88), 0.2); }, 0, 0, -Q);
      f.at(0.86, 0.12, 0, () => optic(f, 0.24, 0, 0, -0.02), 0, -Q, 0);
    }), mats);
  } else {
    const b = group(body);
    b.scale.setScalar(r);
    wear(b, parts('splitter', (f) => f.twice(() => half(f))), mats);
  }
  const ck = clock();
  let spin = 0;
  return {
    root, flashMats: [shell, trim],
    animate(e2, time, i) {
      const dt = ck(time), v = Math.hypot(e2.vel.x, e2.vel.z);
      root.rotation.y = e2.yaw;
      // (it rocks as it rolls, so its optics keep coming back to you)
      spin += (v / r) * dt;
      roll.rotation.x = -Math.sin(spin) * 0.5;
      const s = e2.grounded ? 1 - Math.abs(Math.sin(time * 6 + i)) * 0.03 : 1 + Math.min(0.14, Math.abs(e2.vel.y) * 0.02);
      body.scale.set(1 / Math.sqrt(s), s, 1 / Math.sqrt(s));
      // Hurt: the furnace burns brighter through the joins, and flickers
      const hurt = 1 - e2.hp / (small ? SPLITTER.small.hp : SPLITTER.hp);
      seam.color.set('#ff50d0').multiplyScalar(0.9 + hurt * 1.6 + Math.sin(time * 5 + i) * 0.12 + (hurt > 0.4 && beat(time, 18) % 2 ? 0.7 : 0));
      eye.color.set('#ffe890').multiplyScalar(blink(time, 3.1, 0.12, i) ? 0.1 : 1.3);
    },
  };
}
/** A plate off a ball about y: latitude h0..h1, `a` degrees either side of ahead. */
const slabRing = (r: number, h0: number, h1: number, a: number, thick: number) => ballPlate(r, r, r, -a, a, h0, h1, thick, 0.022, 7, 4);

// --- burrower ------------------------------------------------------------------------------------------------

export function burrowerModel(): EnemyModel {
  const shell = painted('#96602c'), trim = painted('#4a3c30'), lampMat = lamp('#ffd040');
  const root = new THREE.Group(), mound = group(root, 0, -0.5, 0), mats = { shell: shell.mat, trim: trim.mat, iris: lampMat };
  const earth = EARTH(), rock = ROCK();
  mound.add(new THREE.Mesh(MOUND(), earth));
  const chunks: THREE.Mesh[] = [];
  for (let k = 0; k < 9; k++) {
    const a = (k / 9) * Math.PI * 2 + k, c = new THREE.Mesh(CHUNK(k % 3), k % 2 ? rock : earth);
    c.position.set(Math.cos(a) * 0.62, 0.04, Math.sin(a) * 0.62);
    c.rotation.set(k, k * 2, 0);
    mound.add(c);
    chunks.push(c);
  }
  const bot = group(root), lift = group(bot);
  wear(lift, parts('burrower', (f) => {
    // Segments, one behind another, down into the ground
    [[0.34, 0.02, -0.08], [0.38, -0.12, 0.12], [0.35, -0.3, 0.28], [0.28, -0.52, 0.34]].forEach(([r, y, z], k) => f.at(0, y, z, () => {
      f.put('frame', turned([[0, -0.12], [r * 0.82, -0.12], [r * 0.82, 0.12], [0, 0.12]], 18), 0, 0, 0, Q);
      for (const a of [-1, 0, 1]) f.put('shell', drumPlate(r, r * 0.93, a * 50 - 23, a * 50 + 23, -0.09, 0.1, 0.05, 0.018, 6), 0, 0, 0, Q, 0, 0);
      f.put('trim', chamfer(0.1, 0.09, 0.2, 0.025, { tz: 0.4, sz: 0.07 }), 0, r + 0.02, 0);
      if (k < 3) f.put('rubber', hoop(r * 0.86, 0.022, 20), 0, 0, 0.13);
    }, 0.32 * k));
    // The head's collar, lamps either side behind cages
    f.put('trim', turned([[0.2, -0.14], [0.31, -0.13], [0.35, -0.08], [0.35, 0.02], [0.3, 0.05]], 20), 0, 0.02, -0.2, Q);
    f.round(1, () => { for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; f.put('steel', new THREE.CylinderGeometry(0.018, 0.022, 0.03, 6), Math.cos(a) * 0.31, 0.02 + Math.sin(a) * 0.31, -0.345, -Q); } });
    f.twice(() => {
      f.at(0.24, 0.32, -0.14, () => { f.put('frame', chamfer(0.17, 0.14, 0.14, 0.035)); optic(f, 0.05, 0, 0, -0.08); f.put('trim', chamfer(0.19, 0.035, 0.2, 0.012), 0, 0.085, -0.03); }, 0.1, -0.2, 0);
      f.piston([0.2, -0.05, 0.1], [0.27, 0.03, -0.16], 0.03);
      f.put('rubber', hose([[0.2, 0.28, 0.02], [0.3, 0.24, 0.12], [0.3, 0.02, 0.2], [0.24, -0.16, 0.3]], 0.024));
    });
    f.mark('warn', 0.26, 0, 0.27, 0.0, Q + 0.2).mark('stripes', 0.36, 0, 0.352, -0.2, Q);
  }), mats);
  // The head: three cones of teeth round a middle, on a wheel that turns
  const drill = group(lift, 0, 0.02, -0.34);
  wear(drill, parts('burrowDrill', (f) => {
    f.put('frame', turned([[0, -0.1], [0.26, -0.06], [0.29, 0], [0.29, 0.06], [0, 0.06]], 20), 0, 0, 0, Q);
    for (let k = 0; k < 3; k++) f.at(0, 0, 0, () => f.at(0, 0.125, -0.12, () => {
      f.put('steel', turned([[0, -0.2], [0.04, -0.17], [0.13, 0.03], [0.135, 0.07], [0, 0.09]], 14));
      for (let row = 0; row < 4; row++) for (let i = 0; i < 9 - row * 1.5; i++) { const n = Math.ceil(9 - row * 1.5), a = (i / n) * Math.PI * 2 + row, t = row / 4, rr = 0.13 - t * 0.085; f.put('chrome', new THREE.ConeGeometry(0.018, 0.05, 5), Math.cos(a) * (rr + 0.012), 0.03 - t * 0.19, Math.sin(a) * (rr + 0.012), 0, -a, -Q); }
    }, Q + 0.42), 0, 0, (k / 3) * Math.PI * 2);
    f.put('steel', turned([[0, -0.4], [0.03, -0.33], [0.06, -0.12], [0, -0.1]], 10), 0, 0, 0, Q);
  }), mats);
  const claws = [-1, 1].map((s) => {
    const c = group(lift, s * 0.38, -0.1, -0.1), fore = group(c, s * 0.08, -0.16, -0.14);
    wear(c, parts('burrowArm', (f) => { f.put('steel', ball(0.08, 12)).put('frame', chamfer(0.09, 0.09, 0.24, 0.025), 0, -0.08, -0.07, -0.85).put('shell', ballPlate(0.13, 0.13, 0.15, -100, 100, -10, 80, 0.035)); }), mats);
    wear(fore, parts('burrowClaw', (f) => { f.put('steel', ball(0.055, 10)).put('trim', chamfer(0.17, 0.11, 0.16, 0.035), 0, -0.02, -0.07); for (const x of [-0.055, 0, 0.055]) { f.put('steel', chamfer(0.036, 0.05, 0.16, 0.012, { fy: 0.35, fx: 0.4 }), x, -0.04, -0.2, -0.25); } }), mats);
    return { c, fore };
  });
  const ck = clock();
  let spin = 0, rise = 0;
  return {
    root, flashMats: [shell, trim],
    animate(e, time, i) {
      const dt = ck(time), st = e.state ?? 'under';
      root.rotation.y = e.yaw;
      // How far out of the ground it is: 0 under, 1 up
      const want = st === 'up' ? 1 : st === 'rise' ? 0.05 : 0;
      rise += (want - rise) * Math.min(1, dt * (st === 'up' ? 16 : 8));
      bot.visible = rise > 0.02;
      lift.position.y = -1.3 * (1 - rise) + 0.12;
      lift.rotation.x = (1 - rise) * 0.9 + (st === 'up' ? Math.sin(time * 2.4 + i) * 0.06 : 0);
      lift.rotation.z = st === 'up' ? Math.sin(time * 1.7 + i) * 0.06 : 0;
      // The mound: it moves with it, churning; shakes as it's about to come up; lies broken round it while it's up
      const digging = st === 'under' && Math.hypot(e.vel.x, e.vel.z) > 0.1, shaking = st === 'rise';
      mound.scale.set(1 + rise * 0.3, (st === 'under' ? 0.8 : 1) * (1 - rise * 0.55) + (shaking ? Math.abs(Math.sin(time * 40)) * 0.35 : 0), 1 + rise * 0.3);
      mound.position.x = shaking ? Math.sin(time * 70 + i) * 0.05 : 0;
      mound.rotation.y = digging ? time * 2 : 0;
      for (const [k, c] of chunks.entries()) {
        c.position.y = 0.04 + (digging || shaking ? Math.abs(Math.sin(time * 14 + k * 1.7)) * (shaking ? 0.3 : 0.12) : 0);
        c.rotation.x += dt * (digging ? 4 : 0);
      }
      spin += dt * (st === 'up' ? 6 : st === 'rise' || st === 'sink' ? 30 : 0);
      drill.rotation.z = spin;
      claws.forEach((c, k) => { c.c.rotation.x = st === 'up' ? Math.sin(time * 5 + k * Math.PI) * 0.35 : 0.9; c.fore.rotation.x = st === 'up' ? 0.2 + Math.sin(time * 5 + k * Math.PI + 1) * 0.3 : 0; });
      lampMat.color.set(st === 'up' && !blink(time, 0.5, 0.25, i) ? '#ff8020' : '#ffd040').multiplyScalar(1.6);
    },
  };
}
const once = <T>(make: () => T) => { let v: T | undefined; return () => (v ??= make()); };
const EARTH = once(() => new THREE.MeshStandardMaterial({ color: '#54432f', roughness: 0.97, flatShading: true }));
const ROCK = once(() => new THREE.MeshStandardMaterial({ color: '#77706a', roughness: 0.9, flatShading: true }));
const MOUND = once(() => {
  const g = new THREE.IcosahedronGeometry(0.7, 4), p = g.getAttribute('position');
  for (let k = 0; k < p.count; k++) {
    const x = p.getX(k), y = p.getY(k), z = p.getZ(k), n = 1 + Math.sin(x * 9 + z * 5) * 0.12 + Math.cos(z * 11 - x * 3) * 0.1 + Math.sin(x * 23 - z * 19) * 0.05;
    p.setXYZ(k, x * n, Math.max(-0.05, y) * 0.45 * n, z * n);
  }
  g.computeVertexNormals();
  return g;
});
const CHUNKS = new Map<number, THREE.BufferGeometry>();
const CHUNK = (k: number) => { let g = CHUNKS.get(k); if (!g) CHUNKS.set(k, (g = new THREE.DodecahedronGeometry(0.08 + k * 0.04, 0).scale(1, 0.7, 1.2))); return g; };

// --- collector -----------------------------------------------------------------------------------------------

export function collectorModel(): EnemyModel {
  const shell = painted('#2b7f95'), belly = painted('#c9d4d4', { worn: 0.7 }), cell = lamp('#9ff4ff'), eye = lamp('#ff3b9a'), jet = flame('#7ae8ff', 0.6);
  const root = new THREE.Group(), body = group(root), mats = { shell: shell.mat, trim: belly.mat, iris: eye, cell };
  wear(body, parts('collector', (f) => {
    f.put('frame', chamfer(0.3, 0.16, 0.7, 0.05, { fx: 0.8 }), 0, 0, 0);
    f.put('shell', chamfer(0.42, 0.15, 0.6, 0.06, { tx: 0.55, tz: 0.7, fx: 0.6, sz: 0.05 }), 0, 0.1, -0.02);
    f.put('trim', chamfer(0.36, 0.1, 0.62, 0.04, { fx: 0.6, tx: 1.15 }), 0, -0.1, -0.04);
    f.put('shell', chamfer(0.2, 0.09, 0.34, 0.03, { tx: 0.6, tz: 0.6, sz: 0.03 }), 0, 0.1, 0.4);
    // The cell on its back, in a cradle
    f.at(0, 0.17, 0.02, () => { f.put('frame', turned([[0, 0], [0.13, 0], [0.145, 0.02], [0.14, 0.05], [0.11, 0.06], [0.1, 0.03]], 6)); f.put('cell', new THREE.CylinderGeometry(0.095, 0.095, 0.045, 6), 0, 0.03, 0); f.round(6, () => f.put('steel', chamfer(0.03, 0.035, 0.05, 0.01), 0, 0.05, -0.115), 0.52); });
    f.twice(() => {
      f.put('trim', plate([[0.02, 0], [0.13, 0.02], [0.17, 0.08], [0.06, 0.1]], 0.05, 0.014), 0, 0.02, -0.36, -0.3, -0.5, 0);
      f.put('frame', pipe(0.055, 0.2, 0.014, 14), 0.13, 0.0, 0.42, -Q).put('steel', hoop(0.056, 0.008, 14), 0.13, 0, 0.5);
      f.put('steel', rod(0.007, 0.22, 5, 0.003), 0.08, 0.08, -0.5, Q - 0.2 + Math.PI);
    });
    optic(f, 0.075, 0, 0.01, -0.36);
    f.mark('cull', 0.18, 0, 0.176, -0.2, Q);
  }), mats);
  // Wings: two plates each, jointed, so they really flap
  const wings = [1, -1].map((s) => {
    const a = group(body, s * 0.18, 0.02, 0), b = group(a, s * 0.24, 0, 0);
    if (s < 0) { a.scale.x = -1; a.position.x = -0.18; b.position.x = 0.24; }
    wear(a, parts('collectWing', (f) => { f.put('shell', plate([[0, -0.24], [0.24, -0.16], [0.24, 0.16], [0, 0.26]], 0.05, 0.016), 0, 0, 0, Q).put('steel', rod(0.022, 0.34, 8), 0, 0, 0, Q).put('frame', plate([[0.04, -0.12], [0.2, -0.08], [0.2, 0.08], [0.04, 0.12]], 0.03, 0.01), 0, -0.03, 0, Q); }), mats);
    wear(b, parts('collectTip', (f) => { f.put('shell', plate([[0.005, -0.15], [0.2, -0.02], [0.34, 0.2], [0.18, 0.13], [0.005, 0.15]], 0.035, 0.012), 0, 0, 0, Q).put('steel', rod(0.018, 0.28, 8), 0, 0, 0, Q).put('cell', new THREE.BoxGeometry(0.012, 0.012, 0.16), 0.16, 0.02, 0.05, 0, -0.5, 0); }), mats);
    return { a, b };
  });
  const jets = [-0.13, 0.13].map((x) => { const m = new THREE.Mesh(TAIL, jet); m.position.set(x, 0, 0.52); body.add(m); return m; });
  const claw = group(root, 0, -0.2, -0.18);
  wear(claw, parts('collectWrist', (f) => { f.put('frame', rod(0.045, 0.14, 10)).put('steel', turned([[0, -0.1], [0.06, -0.1], [0.075, -0.08], [0.06, -0.05], [0, -0.05]], 12)); }), mats);
  const jaws = [0, 1, 2].map((k) => { const p = group(claw, 0, -0.08, 0); p.rotation.y = (k / 3) * Math.PI * 2; const j = group(p, 0, 0, -0.05); wear(j, parts('collectJaw', (f) => { f.put('steel', chamfer(0.035, 0.12, 0.03, 0.01), 0, -0.06, -0.02, -0.4).put('steel', chamfer(0.028, 0.11, 0.024, 0.008, { tz: 1.4 }), 0, -0.15, -0.01, 0.45); }), mats); return j; });
  return {
    root, flashMats: [shell, belly], noShadow: jets,
    animate(e, time, i) {
      root.rotation.y = e.yaw;
      body.rotation.z = Math.sin(time * 3 + i) * 0.1;
      body.position.y = Math.sin(time * 3 + i) * 0.04;
      wings.forEach(({ a, b }, k) => { const s = k ? -1 : 1; a.rotation.z = s * Math.sin(time * 6 + i) * 0.3; b.rotation.z = Math.sin(time * 6 + i - 0.9) * 0.45; });
      jets.forEach((j, k) => j.scale.set(1, 1, 0.8 + Math.sin(time * 33 + k * 2) * 0.25));
      const clench = 0.5 + Math.sin(time * 5 + i) * 0.5;
      jaws.forEach((j) => (j.rotation.x = -0.1 - clench * 0.45));
      cell.color.set('#9ff4ff').multiplyScalar(0.9 + Math.max(0, Math.sin(time * 4 + i)) * 0.8);
      eye.color.set('#ff3b9a').multiplyScalar(1.4);
    },
  };
}
const TAIL = plume(0.045, 0.01, 0.4).rotateX(-Q);

// --- seeker mine ---------------------------------------------------------------------------------------------

export function mineModel(): EnemyModel {
  const shell = painted('#3b3d44', { metal: 0.6 }), trim = painted('#c8901c'), top = lamp('#ff2020'), jet = flame('#ff9040', 0.6);
  const lights = [0, 1, 2, 3].map(() => lamp('#400000')), root = new THREE.Group(), body = group(root);
  const mats: Record<string, THREE.Material> = { shell: shell.mat, trim: trim.mat, tip: top, l0: lights[0], l1: lights[1], l2: lights[2], l3: lights[3] };
  wear(body, parts('mine', (f) => {
    f.put('frame', ball(0.3, 18));
    // Plates top and bottom, a girdle round the middle, eight lights in it
    for (const s of [1, -1]) f.at(0, 0, 0, () => { f.round(5, () => f.put('shell', ballPlate(0.36, 0.36, 0.36, -33, 33, 14, 66, 0.05, 0.016, 7, 4))); f.put('shell', turned([[0, 0.375], [0.1, 0.365], [0.125, 0.35], [0.12, 0.31]], 10)); }, 0, 0, 0, [1, s, 1]);
    f.put('trim', turned([[0.32, -0.06], [0.375, -0.055], [0.39, -0.035], [0.39, 0.035], [0.375, 0.055], [0.32, 0.06]], 32));
    for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2; f.at(0, 0, 0, () => { f.put('frame', chamfer(0.07, 0.06, 0.03, 0.012), 0, 0, -0.395); f.put(`l${k % 4}`, new THREE.BoxGeometry(0.036, 0.026, 0.02), 0, 0, -0.405); }, 0, a, 0); }
    // Horns
    const horn = (rx: number, ry: number) => f.at(0, 0, 0, () => { f.put('steel', turned([[0, 0.32], [0.065, 0.32], [0.075, 0.34], [0.07, 0.38], [0.04, 0.4], [0.032, 0.5], [0.036, 0.52], [0.022, 0.56], [0, 0.565]], 12)); f.put('trim', hoop(0.055, 0.01, 12), 0, 0.39, 0, Q); }, rx, ry, 0);
    for (let k = 0; k < 5; k++) { horn(0.8, (k / 5) * Math.PI * 2 + 0.63); horn(Math.PI - 0.8, (k / 5) * Math.PI * 2); }
    horn(Math.PI, 0);
    // The light on top, caged
    f.put('frame', turned([[0, 0.36], [0.09, 0.36], [0.1, 0.38], [0.08, 0.41], [0, 0.41]], 14)).put('tip', ball(0.05, 12), 0, 0.43, 0);
    for (let k = 0; k < 4; k++) f.at(0, 0, 0, () => f.put('steel', hose([[0, 0.39, -0.075], [0, 0.46, -0.07], [0, 0.5, 0]], 0.007, 6)), 0, (k / 4) * Math.PI * 2, 0);
    f.mark('tri', 0.12, 0.0, 0.235, -0.285, 0.7);
  }), mats);
  const puff = new THREE.Mesh(JET, jet);
  puff.position.y = -0.36;
  root.add(puff);
  return {
    root, flashMats: [shell, trim], noShadow: [puff],
    animate(e, time, i) {
      body.rotation.y = time * 1.5 + i;
      body.rotation.x = Math.sin(time * 0.7 + i) * 0.3;
      const fuse = e.telegraph > 0;
      top.color.set(Math.floor(time * (fuse ? 24 : 3)) % 2 ? '#ff2020' : '#400000').multiplyScalar(fuse ? 2 : 1.3);
      const lit = Math.floor(time * (fuse ? 40 : e.aware ? 10 : 3)) % 4;
      lights.forEach((m, k) => m.color.set(k === lit || fuse ? '#ff3030' : '#400000').multiplyScalar(k === lit ? 1.8 : 1));
      body.scale.setScalar(fuse ? 1 + Math.sin(time * 40) * 0.08 : 1);
      jet.opacity = e.aware ? 0.5 + Math.sin(time * 30 + i) * 0.3 : 0.2;
    },
  };
}

// --- heavy ---------------------------------------------------------------------------------------------------

const HVY = { hip: -0.42, thigh: 0.46, shin: 0.46, ground: -1.4 };
/**
 * Aiming, its eye burns up to white; lifting, its fists go up over its head; slammed, they're down on the floor and the
 * reactor in its back blazes, vented (open).
 */
export function heavyModel(): EnemyModel {
  const shell = painted('#4c535d'), trim = painted('#7c5a34'), eye = lamp('#ff5a1f'), vent = lamp('#ff6a1f'), core = lamp('#ff8a2a'), muzzle = lamp('#ff4020'), halo = haze('#ff7a30', 0.2);
  const root = new THREE.Group(), body = group(root), mats = { shell: shell.mat, trim: trim.mat, iris: eye, heat: vent, core, tip: muzzle };
  wear(body, parts('heavyHips', (f) => {
    f.put('frame', chamfer(0.62, 0.3, 0.5, 0.09), 0, -0.36, 0).put('trim', chamfer(0.34, 0.34, 0.14, 0.05, { tx: 1.25 }), 0, -0.4, -0.27).put('steel', rod(0.2, 0.26, 20), 0, -0.14, 0);
    f.twice(() => { f.put('shell', chamfer(0.13, 0.4, 0.46, 0.05, { tz: 0.8 }), 0.4, -0.34, 0, 0, 0, 0.22); f.piston([0.2, -0.3, 0.2], [0.26, 0.0, 0.24], 0.045); });
    f.mark('stripes', 0.3, 0, -0.32, -0.342);
  }), mats);
  const torso = group(body, 0, 0.35, 0);
  wear(torso, parts('heavyTorso', (f) => {
    f.put('frame', chamfer(0.86, 0.72, 0.68, 0.14), 0, 0.06, 0).put('frame', chamfer(0.52, 0.24, 0.42, 0.07), 0, -0.36, 0);
    // The chest: a prow of two slabs over a grille that glows
    f.twice(() => {
      f.put('shell', plate([[0, -0.02], [0.4, -0.12], [0.56, 0.08], [0.54, 0.36], [0.36, 0.44], [0, 0.4]], 0.16, 0.045), 0, 0.06, -0.38, 0.14, -0.3, 0);
      f.put('trim', plate([[0.05, 0.05], [0.3, -0.01], [0.38, 0.12], [0.36, 0.26], [0.05, 0.28]], 0.05, 0.018), 0, 0.09, -0.47, 0.14, -0.3, 0);
      f.put('shell', chamfer(0.18, 0.5, 0.52, 0.06, { tz: 0.8 }), 0.46, -0.02, 0.02, 0, 0, -0.1);
      f.put('shell', chamfer(0.2, 0.18, 0.2, 0.05), 0.22, -0.4, -0.18, 0, -0.3, 0);
      // Shoulders: slabs like doors, over a drum
      f.put('steel', rod(0.24, 0.3, 24), 0.66, 0.26, 0, 0, 0, Q);
      f.at(0.8, 0.44, 0, () => { f.put('shell', chamfer(0.5, 0.36, 0.78, 0.1, { tx: 0.66, tz: 0.78, sx: -0.05 })); f.put('trim', chamfer(0.4, 0.13, 0.86, 0.045), 0.05, -0.17, 0); f.put('frame', chamfer(0.12, 0.2, 0.4, 0.035), 0.2, 0.06, 0); f.mark('nine', 0.24, 0.232, 0.04, 0.0, 0, -Q, 0.0).mark('warn', 0.32, 0, 0.0, -0.405, 0.13); f.bolts([[-0.17, 0.08], [0.13, 0.08], [-0.2, -0.08], [0.18, -0.08]], -0.37, 0.026); }, 0, 0, -0.12);
      // Stacks, behind
      f.put('frame', pipe(0.09, 0.5, 0.022, 16), 0.36, 0.62, 0.32, Math.PI + 0.16).put('steel', hoop(0.092, 0.016, 16), 0.36, 0.72, 0.335, Q).put('heat', new THREE.CylinderGeometry(0.06, 0.06, 0.02, 12), 0.36, 0.76, 0.34);
      f.put('rubber', hose([[0.3, 0.2, 0.36], [0.5, 0.1, 0.44], [0.46, -0.2, 0.36], [0.24, -0.4, 0.2]], 0.04)).put('rubber', hose([[0.18, -0.24, 0.4], [0.28, -0.4, 0.36], [0.16, -0.5, 0.16]], 0.032));
    });
    for (let k = 0; k < 4; k++) { f.put('heat', new THREE.BoxGeometry(0.44 - k * 0.04, 0.03, 0.03), 0, -0.06 - k * 0.075, -0.37 + k * 0.03).put('frame', chamfer(0.52 - k * 0.04, 0.04, 0.1, 0.012), 0, -0.025 - k * 0.075, -0.385 + k * 0.03, 0.3); }
    f.mark('cull', 0.34, 0.0, 0.485, -0.2, Q);
    // The reactor's housing: a ring of clamps round it
    f.at(0, 0.05, 0.38, () => {
      f.put('frame', turned([[0.22, 0], [0.34, 0], [0.38, 0.05], [0.38, 0.12], [0.32, 0.16], [0.24, 0.14]], 28), 0, 0, 0, Q);
      for (let k = 0; k < 6; k++) f.at(0, 0, 0, () => f.put('trim', chamfer(0.12, 0.1, 0.16, 0.03, { tz: 0.7 }), 0, 0.33, 0.12), 0, 0, (k / 6) * Math.PI * 2);
      for (let k = 0; k < 3; k++) f.put('steel', chamfer(0.035, 0.52, 0.035, 0.01), 0, 0, 0.21, 0, 0, (k / 3) * Math.PI);
    });
  }), mats);
  const coreMesh = new THREE.Mesh(new THREE.SphereGeometry(0.22, 20, 14), core), coreHalo = new THREE.Mesh(new THREE.CircleGeometry(0.5, 24), halo);
  coreMesh.position.set(0, 0.05, 0.42);
  coreMesh.scale.z = 0.55;
  coreHalo.position.set(0, 0.05, 0.62);
  torso.add(coreMesh, coreHalo);
  const head = group(torso, 0, 0.6, -0.14);
  wear(head, parts('heavyHead', (f) => {
    f.put('frame', turned([[0, -0.14], [0.2, -0.14], [0.22, -0.1], [0.18, -0.04], [0, -0.04]], 18)).put('frame', chamfer(0.34, 0.24, 0.36, 0.07), 0, 0.05, 0);
    f.put('shell', chamfer(0.46, 0.17, 0.46, 0.07, { tx: 0.66, tz: 0.72, sz: 0.04 }), 0, 0.16, 0.0);
    f.twice(() => { f.put('shell', plate([[0.05, -0.16], [0.2, -0.1], [0.24, 0.06], [0.2, 0.12], [0.13, 0.1], [0.14, -0.06], [0.05, -0.09]], 0.14, 0.03), 0, 0.05, -0.2, 0, -0.16, 0).put('steel', rod(0.05, 0.05, 14), 0.2, 0.06, 0.05, 0, 0, Q); });
    optic(f, 0.095, 0, 0.055, -0.17);
    f.put('steel', rod(0.012, 0.3, 6, 0.005), 0.16, 0.34, 0.12).put('trim', chamfer(0.06, 0.1, 0.3, 0.02, { tz: 0.5 }), 0, 0.27, 0.03);
  }), mats);
  // The cannon at its hip, on a ring, so it turns with the beam
  const cannon = group(body, 0.36, -0.62, -0.28);
  wear(cannon, parts('heavyCannon', (f) => {
    f.put('steel', ball(0.13, 14)).put('frame', chamfer(0.2, 0.2, 0.34, 0.05), 0, 0, -0.16).put('shell', chamfer(0.25, 0.1, 0.36, 0.035), 0, 0.12, -0.18);
    f.put('frame', pipe(0.085, 0.3, 0.025, 16), 0, 0, -0.44, Q).put('steel', hoop(0.088, 0.014, 18), 0, 0, -0.4).put('steel', hoop(0.088, 0.014, 18), 0, 0, -0.5).put('tip', new THREE.CircleGeometry(0.058, 16).rotateY(Math.PI), 0, 0, -0.52);
    f.put('rubber', hose([[0.06, 0.05, -0.02], [0.16, 0.1, 0.08], [0.1, 0.26, 0.2]], 0.026));
  }), mats);
  const arms = [1, -1].map((s) => {
    const sh = group(torso, s * 0.86, 0.24, 0), fore = group(sh, 0, -0.5, 0);
    wear(sh, parts('heavyArm', (f) => { f.put('steel', ball(0.17, 16)).put('frame', chamfer(0.22, 0.46, 0.24, 0.06), 0, -0.26, 0).put('shell', chamfer(0.3, 0.3, 0.32, 0.075, { tx: 1.1 }), 0, -0.26, 0); f.piston([0.0, -0.08, 0.17], [0, -0.44, 0.13], 0.042); }), mats);
    wear(fore, parts('heavyFist', (f) => {
      f.put('steel', rod(0.125, 0.3, 18), 0, 0, 0, 0, 0, Q).put('frame', chamfer(0.22, 0.4, 0.22, 0.05), 0, -0.2, 0).put('trim', chamfer(0.36, 0.36, 0.38, 0.09, { tx: 0.8, tz: 0.8 }), 0, -0.24, 0).put('steel', turned([[0.17, -0.44], [0.2, -0.43], [0.2, -0.4], [0.17, -0.39]], 18));
      f.put('frame', chamfer(0.34, 0.26, 0.36, 0.07), 0, -0.56, 0);
      for (let k = 0; k < 4; k++) f.put('steel', chamfer(0.085, 0.2, 0.12, 0.03), -0.135 + k * 0.09, -0.6, -0.18).put('steel', chamfer(0.08, 0.08, 0.2, 0.025), -0.135 + k * 0.09, -0.71, -0.09);
      f.mark('stripes', 0.34, 0, -0.14, -0.172); f.bolts([[-0.12, -0.3], [0.12, -0.3]], -0.2, 0.026);
      f.piston([0.12, 0.04, 0.14], [0.1, -0.36, 0.2], 0.035).piston([-0.12, 0.04, 0.14], [-0.1, -0.36, 0.2], 0.035);
    }), mats);
    return { sh, fore };
  });
  const legs = [1, -1].map((s) => {
    const hip = group(body, s * 0.34, HVY.hip, 0), knee = group(hip, 0, -HVY.thigh, 0), foot = group(knee, 0, -HVY.shin, 0);
    wear(hip, parts('heavyThigh', (f) => { f.put('steel', ball(0.16, 14)).put('frame', chamfer(0.2, 0.44, 0.24, 0.05), 0, -0.22, 0).put('shell', chamfer(0.32, 0.34, 0.36, 0.08, { tx: 1.15, tz: 1.1 }), 0, -0.2, -0.01); f.piston([0, -0.06, 0.2], [0, -0.4, 0.15], 0.045); }), mats);
    wear(knee, parts('heavyShin', (f) => { f.put('steel', rod(0.12, 0.28, 18), 0, 0, 0, 0, 0, Q).put('trim', chamfer(0.24, 0.2, 0.13, 0.05), 0, 0.02, -0.16).put('frame', chamfer(0.18, 0.4, 0.22, 0.05), 0, -0.22, 0).put('shell', chamfer(0.34, 0.32, 0.36, 0.08, { tx: 0.86, tz: 0.9 }), 0, -0.26, -0.01).mark('stripes', 0.26, 0, -0.33, -0.197); f.piston([0.1, -0.04, 0.15], [0.09, -0.4, 0.12], 0.034).piston([-0.1, -0.04, 0.15], [-0.09, -0.4, 0.12], 0.034); }), mats);
    wear(foot, parts('heavyFoot', (f) => { f.put('steel', rod(0.09, 0.26, 14), 0, 0, 0, 0, 0, Q).put('shell', chamfer(0.34, 0.14, 0.4, 0.05, { tx: 0.75, tz: 0.7, sz: 0.04 }), 0, -0.02, -0.05).put('rubber', chamfer(0.4, 0.06, 0.6, 0.02), 0, -0.08, -0.07); for (const x of [-0.12, 0.12]) f.put('trim', chamfer(0.16, 0.1, 0.16, 0.035, { fy: 0.5 }), x, -0.05, -0.32); f.put('trim', chamfer(0.2, 0.1, 0.12, 0.03), 0, -0.05, 0.22); }), mats);
    return { hip, knee, foot };
  });
  const ck = clock();
  let ph = 0, lift = 0, open = 0;
  return {
    root, flashMats: [shell, trim], noShadow: [coreHalo],
    animate(e, time, i) {
      const dt = ck(time), st = e.state ?? 'idle', moving = Math.hypot(e.vel.x, e.vel.z) > 0.1;
      root.rotation.y = e.yaw;
      ph += dt * (moving ? 4.2 : 0);
      // Fists: up over its head lifting; down on the floor in the slam (open)
      lift += ((st === 'lift' ? 1 : st === 'open' ? -1 : 0) - lift) * Math.min(1, dt * (st === 'open' ? 25 : 5));
      const up = Math.max(0, lift), down = Math.max(0, -lift);
      const sink = 0.03 + (moving ? Math.abs(Math.cos(ph)) * 0.05 : Math.sin(time * 1.5 + i) * 0.008) + down * 0.3 - up * 0.02;
      body.position.y = -sink;
      body.rotation.z = moving ? Math.sin(ph) * 0.03 : 0;
      legs.forEach((l, k) => {
        const q = moving ? step(ph + k * Math.PI, 0.26, 0.16) : { y: 0, z: k ? 0.1 : -0.08 };
        bend(l.hip, l.knee, l.foot, HVY.ground + 0.11 - HVY.hip + sink + q.y, q.z, HVY.thigh, HVY.shin);
      });
      torso.rotation.x = -down * 0.55 + up * 0.16 - 0.04;
      torso.rotation.y = moving ? Math.sin(ph) * 0.07 : 0;
      head.rotation.x = down * 0.3 - up * 0.1;
      arms.forEach((a, k) => {
        const s = k ? -1 : 1, swing = moving && !up && !down ? Math.sin(ph + k * Math.PI) * 0.22 : 0;
        a.sh.rotation.set(up * 2.7 + down * 1.05 + swing + 0.1, 0, s * (0.12 + up * 0.12));
        a.fore.rotation.x = 0.35 + up * 0.5 - down * 0.25;
      });
      // Turned at the beam as it sweeps (the cannon's on its hip)
      cannon.rotation.y = e.beamYaw !== undefined ? e.beamYaw - e.yaw : 0;
      const aim = st === 'aim' ? Math.min(1, 1 - e.timer / 1.0) : st === 'sweep' ? 1 : 0;
      eye.color.set('#ff5a1f').lerp(WHITE, aim).multiplyScalar(1.3 + aim * 1.4);
      muzzle.color.set(st === 'sweep' || (st === 'aim' && blink(time, 0.1, 0.05)) ? '#ffffff' : '#ff4020').multiplyScalar(st === 'sweep' ? 2.5 : 0.8 + aim);
      open += ((st === 'open' ? 1 : 0) - open) * Math.min(1, dt * 8);
      core.color.set('#ff8a2a').multiplyScalar(1 + Math.sin(time * 3 + i) * 0.2 + open * (1.6 + throb(time, 18) * 0.6));
      coreMesh.scale.set(1 + open * 0.3, 1 + open * 0.3, 0.55 + open * 0.3);
      halo.opacity = 0.04 + open * 0.22;
      vent.color.set('#ff6a1f').multiplyScalar(0.6 + open * 1.8);
    },
  };
}

// --- a wall machine's eye ------------------------------------------------------------------------------------

/**
 * A wall gun's optic (round 173): opening, its shutters part and it glows up, flickering; open, they're wide and it's
 * white-hot, on you; shut, a dull red slit. Faces local -z (yaw turns it to the field).
 */
export function eyeModel(): EnemyModel {
  const shell = painted('#454b55'), trim = painted('#6e5a34'), iris = new THREE.MeshStandardMaterial({ color: '#ff5a1f', emissive: '#ff3a10', emissiveIntensity: 0.4, roughness: 0.25 }), haloMat = haze('#ff7a30', 0), slit = lamp('#ff4a18');
  const root = new THREE.Group(), mats = { shell: shell.mat, trim: trim.mat, heat: slit };
  wear(root, parts('eyeSocket', (f) => {
    f.put('frame', turned([[0, 0.5], [1.3, 0.5], [1.34, 0.4], [1.34, 0], [1.2, -0.16], [1.02, -0.2], [0.94, -0.12], [0.9, 0.2], [0, 0.24]], 40), 0, 0, 0, Q);
    for (let k = 0; k < 8; k++) f.at(0, 0, 0, () => {
      f.put('shell', plate([[-0.36, 0.98], [0.36, 0.98], [0.52, 1.36], [0.3, 1.5], [-0.3, 1.5], [-0.52, 1.36]], 0.24, 0.05), 0, 0, -0.12);
      f.put('trim', chamfer(0.26, 0.2, 0.2, 0.05), 0, 1.24, -0.26);
      f.bolts([[-0.36, 1.34], [0.36, 1.34], [-0.24, 1.08], [0.24, 1.08]], -0.25, 0.05);
      f.put('steel', chamfer(0.08, 0.3, 0.3, 0.02), 0.52, 1.2, 0.02);
    }, 0, 0, (k / 8) * Math.PI * 2);
    f.twice(() => { f.put('rubber', hose([[1.2, 0.8, 0.2], [1.6, 0.7, 0.1], [1.66, 0.1, 0.1], [1.3, -0.5, 0.2]], 0.07)); f.piston([1.12, 0.9, -0.3], [1.12, 0.2, -0.46], 0.07); f.piston([1.12, -0.9, -0.3], [1.12, -0.2, -0.46], 0.07); });
  }, 0.5), mats);
  const lens = new THREE.Mesh(new THREE.SphereGeometry(0.82, 28, 18), iris);
  root.add(lens);
  const pupil = group(root, 0, 0, -0.62);
  wear(pupil, parts('eyePupil', (f) => { f.put('frame', turned([[0, -0.1], [0.2, -0.08], [0.26, 0], [0.2, 0.08], [0, 0.08]], 20), 0, 0, 0, Q).put('glass', ball(0.16, 14), 0, 0, -0.06, 0, 0, 0, [1, 1, 0.5]); for (let k = 0; k < 6; k++) f.at(0, 0, 0, () => f.put('frame', chamfer(0.05, 0.4, 0.03, 0.01), 0, 0.42, 0.06, -0.35), 0, 0, (k / 6) * Math.PI * 2); }), mats);
  const halo = new THREE.Mesh(HALO, haloMat);
  halo.position.z = -0.45;
  halo.rotation.y = Math.PI;
  root.add(halo);
  const lids = [1, -1].map((s) => {
    const lid = group(root, 0, s * 0.56, -0.92);
    wear(lid, parts(`eyeLid${s}`, (f) => f.at(0, 0, 0, () => {
      f.put('shell', plate([[-1.1, -0.52], [1.1, -0.52], [1.18, 0.1], [0.86, 0.6], [-0.86, 0.6], [-1.18, 0.1]], 0.26, 0.05));
      f.put('trim', plate([[-0.8, -0.2], [0.8, -0.2], [0.86, 0.12], [0.64, 0.42], [-0.64, 0.42], [-0.86, 0.12]], 0.08, 0.025), 0, 0, -0.15);
      f.mark('stripes', 1.9, 0, -0.36, -0.134).bolts([[-1, -0.05], [1, -0.05], [-0.74, 0.5], [0.74, 0.5]], -0.14, 0.05);
      f.put('heat', new THREE.BoxGeometry(1.8, 0.03, 0.06), 0, -0.53, -0.06);
      if (s > 0) f.mark('eye', 0.5, 0, 0.12, -0.195);
    }, 0, 0, 0, [1, s, 1]), 0.5), mats);
    return lid;
  });
  const local = new THREE.Vector3(), ck = clock();
  let open = 0;
  return {
    root, flashMats: [shell, trim], noShadow: [halo],
    animate(e, time, i, eye) {
      const dt = ck(time), st = e.state, want = st === 'sweep' ? 1 : st === 'aim' ? 0.75 : 0;
      root.rotation.y = e.yaw;
      open += (want - open) * Math.min(1, dt * (want > open ? 9 : 14));
      lids.forEach((l, k) => (l.position.y = (k ? -1 : 1) * (0.56 + open * 1.05)));
      // Hot: a flicker opening, white open, a dull ember shut
      const hot = st === 'sweep' ? 1 : st === 'aim' ? (blink(time, 0.12, 0.06) ? 0.8 : 0.35) : 0.1;
      iris.emissive.set('#ff3a10').lerp(WHITE, st === 'sweep' ? 0.55 : 0);
      iris.emissiveIntensity = 0.4 + hot * 2.6 + (st === 'sweep' ? Math.sin(time * 30 + i) * 0.3 : 0);
      haloMat.opacity = hot * 0.6 * open;
      // On you (the camera), as far as its socket lets it
      root.worldToLocal(local.copy(eye)).normalize();
      pupil.position.set(local.x * 0.45, local.y * 0.45, -0.62);
      pupil.rotation.set(local.y * 0.5, -local.x * 0.5, 0);
      pupil.visible = open > 0.3;
    },
  };
}
const HALO = new THREE.RingGeometry(0.85, 1.6, 32);

export const MODELS: Partial<Record<Enemy['kind'], (e: Enemy) => EnemyModel>> = {
  heavy: heavyModel, eye: eyeModel, hollow: hollowModel, drone: droneModel, hopper: hopperModel, sentry: sentryModel, rammer: rammerModel, warden: wardenModel,
  bomber: bomberModel, splitter: splitterModel, burrower: burrowerModel, collector: collectorModel, mine: mineModel,
};
