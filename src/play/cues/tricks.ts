// POINT OF VIEW: what's only so from where you're stood, and PENROSE.
import * as THREE from 'three';
import { type SimEvent } from '../../game/sim';
import { VANTAGE } from '../../story/script';
import { rumble } from '../../gamepad';
import { airBursts, dialogue, hud, input, particles, sound, view } from '../stage';
import { overRoad, said, sim, watcher } from '../load';
import type { Heard } from './heard';

/** SCALE, over the rim of its town: it comes up over one side or the other, big as a hill, and watches you go by.
 *  In the street where you're small it's at the far end, over the rooftops. It ducks for its own fight. */
export function watchOver(dt: number): void {
  if (!watcher) return;
  const w = watcher, p = sim.player.pos, s = w.b.scale!, fighting = !!sim.boss && sim.boss.mode !== 'dormant';
  const town = Math.abs(p.x) < 60, on = !fighting && (sim.small || (town && p.z < 330 && p.z > -50));
  w.up += ((on ? 1 : 0) - w.up) * (1 - Math.exp(-1.6 * dt));
  if (w.up < 0.02) { w.mesh.sync(null, sim.time, dt, []); w.side = Math.sin(p.z * 0.013) > 0 ? 1 : -1; return; }
  const size = sim.small ? 20 : 11;
  s.size += (size - s.size) * (sim.small ? 1 : 1 - Math.exp(-3 * dt));
  if (sim.small) Object.assign(w.b.pos, { x: p.x * 0.4 + 600 * 0.6, y: -4, z: sim.level.proportion!.shrink!.hammers.min.z - 58 });
  else {
    // (down behind the rim, across to the other side, and up again)
    const want = Math.sin(p.z * 0.013) > 0 ? 1 : -1;
    if (want !== w.side) { w.up -= dt * 2.6; if (w.up < 0.05) w.side = want; }
    w.b.pos.x = w.side * 53;
    w.b.pos.z += (p.z - 30 - w.b.pos.z) * (Math.abs(p.z - 30 - w.b.pos.z) > 60 ? 1 : 1 - Math.exp(-1.2 * dt));
    w.b.pos.y = -38 + 44 * w.up + Math.sin(sim.time * 0.9) * 0.6;
  }
  w.b.yaw = Math.atan2(-(p.x - w.b.pos.x), -(p.z - w.b.pos.z)) + 0.55; // (a little aside, so its blue arm's not across its eye)
  w.b.flash = sim.stretches.some((q) => q.spec.kind === 'gate' && q.state === 'out') ? 0.1 : 0;
  w.mesh.sync(w.b, sim.time, dt, []);
}

/** VANTAGE over the road, ahead of you, turning; it's gone before you're down. */
export function watchRoad(dt: number): void {
  const w = overRoad, f = sim.fold;
  if (!w || !f) return;
  const p = sim.player.pos, on = f.on && p.z > f.spec.end + 14;
  if (w.chase !== f.on && !f.on && f.gone < f.spec.pieces.length) sound.music('vantage'); // (you fell: back to the top of it, and its peace)
  w.chase = f.on;
  w.up += ((on ? 1 : 0) - w.up) * (1 - Math.exp(-2 * dt));
  if (w.up < 0.02) return w.mesh.sync(null, sim.time, dt, null);
  const z = p.z - 30, lag = Math.abs(w.b.pos.z - z) > 50 ? 1 : 1 - Math.exp(-2.5 * dt);
  w.b.pos.x = f.spec.pieces[0].min.x + 3.5 + Math.sin(sim.time * 0.6) * 5;
  w.b.pos.z += (z - w.b.pos.z) * lag;
  w.b.pos.y += (p.y + 1 + (1 - w.up) * 40 - w.b.pos.y) * (lag === 1 ? 1 : 1 - Math.exp(-3 * dt));
  w.b.penrose!.yaw += dt * (0.9 + (f.strikes.some((s) => s.t !== null && s.t > 0) ? 3 : 0));
  w.b.flash = f.strikes.some((s) => s.t !== null && s.t <= 0 && s.t > -0.15) ? 0.1 : 0;
  w.mesh.sync(w.b, sim.time, dt, null, null, true);
}

/** POINT OF VIEW's second half, and VANTAGE's acts: what they sound, look and feel like, and what's said. */
function illusionCue(ev: SimEvent, ear: THREE.Vector3): void {
  const once = (id: string) => { if (VANTAGE[id] && !said.has(`il-${id}`)) { said.add(`il-${id}`); dialogue.radio(VANTAGE[id], true); } };
  const PINK = ['#ffffff', '#ff8ab8', '#fde8f0'];
  if (ev.type === 'toy') {
    const deep = Math.max(0.4, 1.7 - Math.log2(Math.max(0.3, ev.size) + 1) * 0.5); // (the bigger, the deeper)
    switch (ev.what) {
      case 'grab': sound.play('select', { volume: 0.6, rate: deep }); particles.burst(ev.at, PINK, 8, 2, 0.05, 0.4, 0); once('toyGrab'); break;
      case 'drop': sound.play('whoosh', { volume: 0.4, rate: deep }); break;
      case 'nowhere': sound.play('deflect', { volume: 0.5, rate: 0.6 }); hud.say('NO ROOM THERE', 0.9); break;
      case 'tooBig': sound.play('deflect', { volume: 0.5, rate: 0.6 }); hud.say('TOO BIG FROM HERE: GET FURTHER AWAY', 1.6); break;
      case 'land': {
        sound.play('land', { volume: Math.min(1, 0.3 + ev.size * 0.15), rate: deep });
        if (ev.size > 1.8) { view.shake = Math.max(view.shake, Math.min(0.5, ev.size * 0.07)); sound.synth('bash', { volume: Math.min(0.8, ev.size * 0.12) }); }
        particles.burst({ ...ev.at, y: ev.at.y - ev.size / 2 }, ['#ffffff', '#e8d8d0'], Math.round(6 + ev.size * 5), 2 + ev.size, 0.1, 0.6, 2);
        break;
      }
      case 'lost': sound.synth('pop', { volume: 0.6 }); particles.burst(ev.at, PINK, 20, 4, 0.08, 0.6, 1); hud.say("IT'S BACK WHERE IT WAS", 1.2); break;
      case 'light': sound.play('deflect', { volume: 0.6, rate: 0.6 }); hud.note('TOO LIGHT', 'it wants something bigger on it', 2.5, '#ff8ab8'); once('toyLight'); break;
      case 'set':
        sound.play('checkpoint', { volume: 0.9, rate: 0.9 });
        sound.synth('rumble', { volume: 0.7 });
        view.shake = Math.max(view.shake, 0.4);
        particles.burst(ev.at, PINK, 60, 9, 0.14, 1.1, 2);
        once('toySet');
    }
  } else if (ev.type === 'model') {
    if (ev.what === 'step') sound.play('land', { volume: 0.45, rate: 2.4 + Math.random() * 0.3, at: ev.at, listener: ear });
    else if (ev.what === 'woke') { sound.play('door', { volume: 0.4, rate: 2, at: ev.at, listener: ear }); once('modelWoke'); }
    else if (ev.what === 'still') sound.play('land', { volume: 0.35, rate: 2.2, at: ev.at, listener: ear });
    else if (ev.what === 'touch') { sound.synth('bash', { volume: 0.7 }); view.shake = Math.max(view.shake, 0.4); rumble(input.padDevice, 200, 0.7, 0.7); once('modelTouch'); }
    else if (ev.what === 'set') { sound.play('checkpoint', { volume: 0.7, rate: 1.3 }); particles.burst({ ...ev.at, y: ev.at.y + 1 }, PINK, 30, 4, 0.1, 1, -1); hud.say('POSED', 1); once('modelSet'); }
    else { sound.play('door', { volume: 1, rate: 0.7 }); sound.synth('rumble', { volume: 0.5 }); once('modelGate'); }
  } else if (ev.type === 'stair') {
    if (ev.out) { sound.play('checkpoint', { volume: 0.8, rate: 0.9 }); hud.say('OUT!', 1); once('stairOut'); }
    else { sound.play('glitch', { volume: 0.25, rate: 1.8 }); if (ev.n === 1) once('stair1'); if (ev.n === 3) once('stair3'); }
  } else if (ev.type === 'glass') {
    if (ev.what === 'start') { sound.play('whoosh', { volume: 0.7, rate: 0.8 }); hud.note('THROUGH THE GLASS', "it's there once you've seen it. keep up", 3, '#a8d8f8'); }
    else if (ev.what === 'on') { sound.play('select', { volume: 0.3, rate: 1.7, at: ev.at, listener: ear }); particles.burst(ev.at, ['#ffffff', '#c8ecff'], 6, 1.6, 0.06, 0.4, -1); }
    else sound.play('whoosh', { volume: 0.2, rate: 2, at: ev.at, listener: ear });
  } else if (ev.type === 'fold') {
    const d = Math.hypot(ev.at.x - sim.player.pos.x, ev.at.z - sim.player.pos.z);
    if (ev.what === 'start') { sound.synth('rumble', { volume: 1 }); sound.music('chase'); view.shake = Math.max(view.shake, 0.6); hud.note('RUN', "it's folding up behind you", 2.5, '#ff4070'); once('foldStart'); }
    else if (ev.what === 'piece') { const k = Math.max(0, 1 - d / 30); sound.play('land', { volume: 0.8 * k, rate: 0.55 }); sound.play('whoosh', { volume: 0.4 * k, rate: 0.6 }); view.shake = Math.max(view.shake, 0.3 * k); particles.burst(ev.at, ['#f4c8b8', '#ffffff', '#c890b0'], 8, 4, 0.12, 0.7, 5); }
    else if (ev.what === 'aim') sound.synth('whistle', { volume: 0.35 });
    else if (ev.what === 'fell') { sound.play('explode', { volume: 0.7, rate: 1.1, at: ev.at, listener: ear }); view.shake = Math.max(view.shake, 0.35); particles.burst(ev.at, PINK, 30, 9, 0.12, 0.6, 4); }
    else if (ev.what === 'end') { sound.music('vantage'); once('foldEnd'); }
  } else if (ev.type === 'tileOut') {
    sound.play('crumble', { volume: 0.8, rate: 1.2 });
    particles.burst(ev.at, ['#a8d8f8', '#ffffff', '#3a78b0'], 34, 8, 0.14, 0.8, 9);
  } else if (ev.type === 'whooshed') {
    sound.play('whoosh', { volume: 1, rate: 1.1 });
  } else if (ev.type === 'vantageCue') {
    switch (ev.what) {
      case 'scatter':
        sound.play('glitch', { volume: 0.6, rate: 0.8 });
        sound.play('whoosh', { volume: 1, rate: 0.6 });
        particles.burst(ev.at, PINK, 50, 14, 0.16, 0.9, 0);
        if (!said.has('il-act2')) hud.note('IN BITS', 'three eyes. from one of them, it all lines up', 4, '#ff8ab8');
        once('act2');
        break;
      case 'wrong': sound.play('deflect', { volume: 0.7, rate: 0.5 }); hud.say('NOT FROM HERE', 1); break;
      case 'snap':
        sound.synth('clang', { volume: 1 });
        sound.play('weakHit');
        view.hitStop = Math.max(view.hitStop, 0.09);
        view.shake = Math.max(view.shake, 0.5);
        particles.burst(ev.at, PINK, 70, 12, 0.16, 1, 2);
        airBursts.start(ev.at, { colour: '#ff8ab8', reach: 7, jet: false });
        hud.say("IT'S TOGETHER! SHOOT IT!", 1.6);
        once('snap');
        break;
      case 'floor':
        sound.synth('rumble', { volume: 1 });
        view.shake = Math.max(view.shake, 0.7);
        hud.note("DON'T LOOK DOWN", '(at the pink ones.) blue: eyes on them. pink: eyes off them', 5, '#f0a0c8');
        once('act3');
        break;
      case 'away':
        sound.synth('rumble', { volume: 1 });
        sound.play('whoosh', { volume: 1, rate: 0.4 });
        hud.note("IT'S RUNNING", "it's getting smaller. isn't it?", 4, '#ff8ab8');
        once('act4');
        break;
      case 'small': sound.play('select', { volume: 0.9, rate: 1.6 }); hud.note("IT'S TINY", `look at it, and pick it up`, 5, '#ffffff'); once('small'); break;
      case 'taken': sound.synth('pop', { volume: 1 }); sound.play('select', { volume: 0.8, rate: 2 }); view.hitStop = Math.max(view.hitStop, 0.12); once('taken'); break;
      case 'dashed':
        sound.synth('clang', { volume: 1 });
        sound.play('explode', { volume: 1, rate: 1.3 });
        particles.burst(ev.at, [...PINK, '#b088b8'], 120, 13, 0.14, 1.4, 9);
        airBursts.start(ev.at, { colour: '#ff8ab8', reach: 6, jet: false });
        view.shake = Math.max(view.shake, 0.9);
        view.hitStop = Math.max(view.hitStop, 0.14);
        rumble(input.padDevice, 500, 1, 1);
    }
  }
}

/** Tricks of the eye. */
export function trickCues(ev: SimEvent, { ear }: Heard): boolean {
  switch (ev.type) {
    case 'vantagePad':
      if (!said.has(`vpad${ev.index}`)) {
        said.add(`vpad${ev.index}`);
        hud.note('THE EYE', 'look across from here', 3, '#ff8ab8');
      }
      sound.play('select', { volume: 0.4, rate: 0.8 });
      break;
    case 'vantageAligned':
      // It lines up: a chime, a shimmer along it, and it's real
      sound.play('checkpoint', { volume: 0.8, rate: 1.2 });
      sound.play('whoosh', { volume: 0.6, rate: 0.7 });
      particles.burst(ev.at, ['#ffffff', '#ff8ab8', '#fde8f0'], 40, 6, 0.12, 1.2, -1);
      if (ev.index >= 6) break; // (on the run: no time to talk)
      dialogue.radio([VANTAGE.aligned, VANTAGE.aligned2, VANTAGE.aligned3, VANTAGE.aligned4, VANTAGE.aligned5, VANTAGE.aligned6][ev.index] ?? VANTAGE.aligned2, true);
      break;
    case 'gazeStone':
      // A stone comes (a soft chime) or goes (a breath)
      sound.play(ev.on ? 'select' : 'whoosh', { volume: ev.on ? 0.18 : 0.2, rate: ev.on ? (ev.shy ? 1.1 : 1.5) : 1.8, at: ev.at, listener: ear });
      if (ev.on) particles.burst(ev.at, ev.shy ? ['#ffffff', '#f0a0c8'] : ['#ffffff', '#a8d8f8'], 5, 1.5, 0.06, 0.4, -1);
      break;
    case 'magma':
      // Its beam melts the stone
      particles.burst({ ...ev.at, y: ev.at.y + 0.2 }, ['#fff2a0', '#ff9a20', '#d83010', '#3a2228'], 40, 7, 0.12, 0.8, 9);
      sound.play('explode', { volume: 0.5, rate: 0.7, at: ev.at, listener: ear });
      if (!said.has('vmagma')) {
        said.add('vmagma');
        dialogue.radio(VANTAGE.magma, true);
      }
      break;
    case 'magmaBurn':
      particles.burst(ev.at, ['#fff2a0', '#ff9a20', '#d83010'], 16, 4, 0.08, 0.5, 6);
      sound.play('splash', { volume: 0.5, rate: 1.6 });
      break;
    case 'looped':
      sound.play('glitch', { volume: 0.25, rate: 1.8 });
      if (ev.n === 1) dialogue.radio(VANTAGE.loop1, true);
      if (ev.n === 3) dialogue.radio(VANTAGE.loop3, true);
      break;
    case 'loopThrough':
      sound.play('door', { volume: 0.8 });
      sound.play('checkpoint', { volume: 0.6, rate: 0.9 });
      dialogue.radio(ev.index === 1 ? VANTAGE.through2 : VANTAGE.through, true);
      break;
    case 'vantageWhole':
      if (ev.whole) {
        sound.play('select', { volume: 0.7, rate: 1.4 });
        if (!said.has('vwhole')) {
          said.add('vwhole');
          dialogue.radio(VANTAGE.whole, true);
        }
      }
      break;
    case 'vantageTurned':
      sound.play('whoosh', { volume: 0.7, rate: 0.6 });
      if (!said.has('vturned')) {
        said.add('vturned');
        dialogue.radio(VANTAGE.turned, true);
      }
      break;
    case 'toy': case 'model': case 'stair': case 'glass': case 'fold': case 'tileOut': case 'whooshed': case 'vantageCue': illusionCue(ev, ear); break;
    default: return false;
  }
  return true;
}
