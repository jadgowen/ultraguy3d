// The night line: rails, trains and swings, and SPLINE.
import { type SimEvent } from '../../game/sim';
import { type SplineEvent } from '../../game/spline';
import { RAILYARD } from '../../story/script';
import { keysFor } from '../../keys';
import type { Vec3 } from '../../game/collision';
import { rumble } from '../../gamepad';
import { airBursts, dialogue, hud, input, particles, settings, sound, view } from '../stage';
import { said, sim } from '../load';

/** SPLINE's fight, as it goes: how each thing it does sounds and shows, what to do about it (the first time or two),
 *  and what Rivet makes of it. */
function splineEvent(what: SplineEvent, at: Vec3): void {
  const jump = keysFor(settings.keys, 'jump'), kneel = keysFor(settings.keys, 'slide');
  /** Rivet, once. */
  const once = (id: string) => {
    if (said.has(`sp-${id}`)) return;
    said.add(`sp-${id}`);
    if (RAILYARD[id]) dialogue.radio(RAILYARD[id], true);
  };
  /** What to do, the first `times` times. */
  const hint = (id: string, title: string, sub: string, colour: string, times = 2) => {
    for (let i = 0; i < times; i++) {
      if (said.has(`sph-${id}${i}`)) continue;
      said.add(`sph-${id}${i}`);
      hud.note(title, sub, 2, colour);
      return;
    }
  };
  const RED = '#ff5a8a', GOLDEN = '#ffd23f';
  switch (what) {
    case 'drawn':
      sound.play('checkpoint', { volume: 0.7, rate: 0.7 });
      particles.burst(at, ['#6fe8ff', '#ffffff'], 40, 10, 0.12, 1, 0);
      view.shake = Math.max(view.shake, 0.25);
      break;
    case 'aboard':
      once('aboard');
      hint('handles', 'SHOOT ITS HANDLES', 'the gold ones · off, it has to draw its line', GOLDEN, 1);
      break;
    case 'knots':
      sound.play('whoosh', { volume: 0.6, rate: 1.4 });
      hint('knots', 'KNOTS', `stick to a side + ${jump}: hop to the clear rail · or shoot them`, RED);
      break;
    case 'lash':
      sound.play('whoosh', { volume: 0.7, rate: 0.9 });
      hint('lash', 'LASHES', `low: ${jump} · high: kneel, ${kneel}`, RED);
      break;
    case 'beamWarn':
      sound.play('zap', { volume: 0.5, rate: 1.5 });
      hint('beam', 'TWO RAILS BURN', 'be on the third', RED);
      break;
    case 'beam':
      sound.synth('cullzap', { volume: 0.7 });
      view.shake = Math.max(view.shake, 0.12);
      break;
    case 'erase':
      sound.synth('cullzap', { volume: 0.6 });
      sound.play('glitch', { volume: 0.5, rate: 1.2 });
      hint('erase', 'RAILS ERASED', `off the ones that flicker · all three: ${jump}`, RED);
      break;
    case 'charge':
      sound.synth('horn', { volume: 0.9 });
      hint('charge', "IT'S COMING DOWN YOUR RAIL", 'off it!', RED);
      once('charge');
      break;
    case 'overtake':
      sound.synth('horn', { volume: 0.9 });
      hint('overtake', 'BEHIND YOU!', 'off the red rail!', RED);
      break;
    case 'pass':
      sound.play('whoosh', { volume: 1, rate: 0.6 });
      view.shake = Math.max(view.shake, 0.4);
      rumble(input.padDevice, 260, 0.7, 0.7);
      break;
    case 'bare':
      sound.play('weakHit');
      hint('bare', 'NO HANDLES', 'it has to draw its line', GOLDEN, 1);
      break;
    case 'laid':
      sound.play('select', { volume: 0.8, rate: 1.2 });
      if (sim.boss?.spline?.line?.last) hud.note('THE LAST LINE', 'ride it, all the way through', 2.6, GOLDEN);
      else hint('line', 'ITS LINE!', 'hop out to the gold rail · ride it through the nodes', GOLDEN, 3);
      once(sim.boss?.spline?.line?.last ? 'lastLine' : 'laid');
      break;
    case 'missed':
      sound.play('glitch', { volume: 0.4, rate: 0.8 });
      once('missed');
      break;
    case 'faded':
      sound.play('whoosh', { volume: 0.5, rate: 1.2 });
      break;
    case 'kink':
      sound.play('explode', { volume: 0.7, rate: 1.2 });
      sound.play('weakHit');
      view.hitStop = Math.max(view.hitStop, 0.06);
      view.shake = Math.max(view.shake, 0.35);
      airBursts.start(at, { colour: '#ff2f6e', reach: 6, jet: false });
      particles.burst(at, ['#ff2f6e', '#ffffff', '#ffd23f'], 50, 11, 0.13, 0.9, 2);
      hud.note('KINKED!', 'give it everything', 2.2, GOLDEN);
      once('kink');
      break;
    case 'unkink':
      sound.play('glitch', { volume: 0.5, rate: 1.4 });
      break;
    case 'phase':
    case 'last':
      sound.play('explode', { volume: 0.9, rate: 0.8 });
      sound.play('glitch', { volume: 0.7, rate: 0.6 });
      view.hitStop = Math.max(view.hitStop, 0.08);
      view.shake = Math.max(view.shake, 0.5);
      rumble(input.padDevice, 400, 0.9, 0.7);
      for (let i = 0; i < 3; i++) particles.burst(at, ['#ffffff', '#6fe8ff', '#ff2f6e'], 26, 6 + i * 5, 0.13, 1.2, 0);
      dialogue.radio(what === 'last' ? RAILYARD.last : sim.boss!.spline!.phase === 1 ? RAILYARD.phase2 : RAILYARD.phase3, true);
      break;
  }
}

/** On the rails. */
export function railCues(ev: SimEvent): boolean {
  switch (ev.type) {
    case 'grindStart':
      // On a rail: a clank, sparks
      sound.play('land', { volume: 0.7, rate: 1.6 });
      sound.synth('clang', { volume: 0.25 });
      particles.burst(ev.at, ['#fff4c0', '#ffb040', '#ffffff'], 18, 5, 0.06, 0.4, 8);
      break;
    case 'grindBoost':
      // Kneeling low for a boost: a roar of sparks, a whoosh
      sound.play('whoosh', { volume: 0.8, rate: 1.6 });
      sound.synth('clang', { volume: 0.2 });
      particles.burst(ev.at, ['#ffffff', '#ffe060', '#ff8a20'], 30, 7, 0.07, 0.5, 6);
      if (!said.has('sboost')) {
        said.add('sboost');
        hud.note('BOOST!', '', 0.8, '#ffe060');
      }
      break;
    case 'railHop':
      // Across to another rail: a whoosh, sparks off the one you left
      sound.play('whoosh', { volume: 0.55, rate: 1.5 });
      particles.burst(ev.at, ['#fff4c0', '#7af0ff', '#ffffff'], 12, 4, 0.05, 0.3, 6);
      break;
    case 'trainComing':
      // An oncoming train set off down its rail at you: its horn
      sound.synth('horn', { volume: 0.9 });
      if (!said.has('strain')) {
        said.add('strain');
        hud.note('TRAIN! OFF ITS RAIL', '', 1.6, '#ffd23f');
      }
      break;
    case 'railCulling':
      sound.synth('cullzap', { volume: 0.6 });
      particles.burst(ev.at, ['#ff3a2a', '#ffffff', '#7af0ff'], 14, 4, 0.05, 0.4, 4);
      break;
    case 'railCrash':
      // Through a barrier: a smash, splinters, a jolt
      sound.play('crumble', { volume: 0.9, rate: 1.1 });
      sound.synth('clang', { volume: 0.35 });
      particles.burst(ev.at, ['#ffd23f', '#1a1a1a', '#ffffff', '#ff8a20'], 34, 8, 0.1, 0.7, 10);
      view.shake = Math.max(view.shake, 0.35);
      if (!said.has('scrash')) {
        said.add('scrash');
        hud.note('CRASH!', 'hop round them · jump the low beams · boost under the high ones', 2.4, '#ff8a20');
      }
      break;
    case 'swingStart':
      sound.play('whoosh', { volume: 0.6, rate: 0.9 });
      if (!said.has('sswing')) {
        said.add('sswing');
        hud.note('SWING', `${keysFor(settings.keys, 'jump')}: let go`, 2, '#ffe060');
      }
      break;
    case 'grindEnd':
      if (ev.time > 1.5 && !sim.level.grindRun) hud.note(`GRIND ${ev.time.toFixed(1)}s`, '', 1.2, '#7af0ff'); // (a grind run's all grinding)
      if (ev.jumped) sound.play('whoosh', { volume: 0.5, rate: 1.3 });
      break;
    case 'nodeBroken':
      sound.play('crumble', { volume: 0.9, rate: 1.2 });
      sound.play('checkpoint', { volume: 0.5, rate: 1.5 });
      particles.burst(ev.at, ['#ffe060', '#7af0ff', '#ffffff'], 40, 9, 0.1, 0.8, 2);
      if (!said.has('snode')) {
        said.add('snode');
        dialogue.radio(RAILYARD.node, true);
      }
      break;
    case 'splineShot':
      particles.burst(ev.at, ev.what === 'knot' ? ['#ff2f6e', '#ffffff'] : ['#ffd23f', '#ffffff'], ev.off ? 34 : 5, ev.off ? 9 : 4, ev.off ? 0.12 : 0.06, ev.off ? 0.7 : 0.25, 4);
      sound.play(ev.off ? 'crumble' : 'hit', { volume: ev.off ? 0.8 : 0.6, rate: ev.off ? 1.4 : 1.3 });
      if (ev.off) {
        view.hitStop = Math.max(view.hitStop, 0.03);
        view.shake = Math.max(view.shake, 0.12);
      }
      break;
    case 'spline':
      splineEvent(ev.what, ev.at);
      break;
    default: return false;
  }
  return true;
}
