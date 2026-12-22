// Home's games: the range, hide and seek, the ball; and the springs and drifts out on the way.
import { type SimEvent } from '../../game/sim';
import { RANGE, bestOf, medalFor } from '../../game/range';
import { MISSION1 } from '../../story/script';
import { SIGN } from '../../levels/mission1';
import { storeSave } from '../../save';
import { rumble } from '../../gamepad';
import { airBursts, dialogue, hud, input, particles, save, sound, speedLines, view } from '../stage';
import { springTown } from '../load';
import { ballCue, rangeCount, seekCue, setRangeCount, setRangeHold } from '../home';
import type { Heard } from './heard';

/** For fun. */
export function homeCues(ev: SimEvent, { ear }: Heard): boolean {
  switch (ev.type) {
    case 'rangeStart':
      // The count: 3, 2, 1 (the rest in the frame), then GO
      setRangeCount(RANGE.countdown);
      setRangeHold(0);
      hud.say(String(rangeCount), 0.9);
      sound.play('select', { volume: 0.6 });
      if (!save.met.includes('range')) {
        save.met.push('range');
        storeSave(save);
        hud.note('THE RANGE', `break all ${ev.n} targets, quick as you can · the steel-rimmed ones only to the Edge Blade · beat ${RANGE.medals.map((m) => `${m.name.toLowerCase()} ${m.time}s`).reverse().join(', ')}`, 7, '#e83a3a');
      }
      break;
    case 'coil': {
      if (ev.what === 'press') {
        sound.synth('clang', { volume: 0.35, at: ev.at, listener: ear });
        break;
      }
      if (ev.what === 'down') {
        // Down again, from a long way up
        particles.burst(ev.at, ['#c9d2dc', '#9aa6b4', '#ffffff'], 26, 6, 0.09, 0.5, 5);
        sound.play('land', { volume: 0.9, rate: 0.7 });
        view.shake = Math.max(view.shake, 0.28);
        rumble(input.padDevice, 220, 0.8, 0.5);
        break;
      }
      // Thrown: lime off the coil, a kick wide, the wind (and off the beam, all of it more)
      const big = ev.what === 'fling';
      airBursts.start({ x: ev.at.x, y: ev.at.y + 0.3, z: ev.at.z }, { colour: '#c8ff3a', reach: big ? 5 : 3 });
      particles.burst(ev.at, ['#c8ff3a', '#f4ffd8', '#ffffff'], big ? 50 : 26, big ? 12 : 8, 0.09, 0.6, 4);
      sound.play('jump', { volume: 1, rate: big ? 0.45 : 0.6 });
      sound.play('whoosh', { volume: big ? 1 : 0.7, rate: big ? 0.5 : 0.8 });
      view.dashKick = Math.max(view.dashKick, big ? 20 : 12);
      speedLines.burst(1);
      view.shake = Math.max(view.shake, big ? 0.35 : 0.14);
      rumble(input.padDevice, big ? 400 : 200, 0.7, 0.9);
      break;
    }
    case 'chase': {
      // VERTEX, on ahead of you
      const far = Math.hypot(ev.at.x - ear.x, ev.at.y - ear.y, ev.at.z - ear.z), near = Math.max(0, 1 - far / 45);
      if (ev.what === 'hop') sound.play('jump', { volume: 0.7, rate: 0.55, at: ev.at, listener: ear });
      else if (ev.what === 'land') {
        sound.play('land', { volume: 0.7, rate: 0.8, at: ev.at, listener: ear });
        particles.burst(ev.at, ['#c9d2dc', '#9aa3ad'], 10, 4, 0.07, 0.4, 3);
        springTown?.crack(ev.at, 0.6);
      } else if (ev.what === 'stomp' || ev.what === 'heavy') {
        const heavy = ev.what === 'heavy';
        particles.burst(ev.at, heavy ? ['#c9d2dc', '#8a8e98', '#ffffff'] : ['#ff5a1f', '#ffb03a', '#c9d2dc'], heavy ? 40 : 18, heavy ? 10 : 7, 0.1, 0.7, 5);
        sound.play('explode', { volume: heavy ? 0.9 : 0.55, rate: heavy ? 0.6 : 0.8, at: ev.at, listener: ear });
        if (!heavy) sound.synth('erupt', { volume: 0.3, at: ev.at, listener: ear });
        view.shake = Math.max(view.shake, (heavy ? 0.45 : 0.22) * near);
        rumble(input.padDevice, 200, near * 0.8, near * 0.5);
        springTown?.crack(ev.at, 1.2);
      } else if (ev.what === 'topple') {
        sound.synth('clang', { volume: 0.9, at: ev.at, listener: ear });
        sound.play('crumble', { volume: 0.8, rate: 0.5 });
        dialogue.radio(MISSION1.topple, true);
      } else {
        // The sign's down: all sixteen metres of it, flat
        sound.play('explode', { volume: 1, rate: 0.5 });
        sound.play('crumble', { volume: 0.9, rate: 0.7 });
        for (const z of [SIGN.z - 3, SIGN.z - 8, SIGN.far + 1]) for (const x of [-SIGN.half, SIGN.half]) particles.burst({ x, y: 4, z }, ['#c9d2dc', '#9aa6b4', '#ffe08a'], 18, 6, 0.12, 0.8, 4);
        view.shake = Math.max(view.shake, 0.5);
        rumble(input.padDevice, 400, 0.9, 0.6);
        view.hitStop = Math.max(view.hitStop, 0.05);
      }
      break;
    }
    case 'drift':
      // Caught by a gravity band: a whoosh, a puff of violet
      sound.play('whoosh', { volume: 0.6, rate: ev.lift ? 0.7 : 1 });
      particles.burst(ev.at, ['#b07aff', '#e0c8ff'], 10, 3, 0.06, 0.4, 2);
      break;
    case 'rangeGo':
      hud.say('GO!', 1);
      sound.play('ready', { volume: 0.8 });
      break;
    case 'rangeHit':
      particles.burst(ev.at, ['#e83a3a', '#f4f0e8', '#ffd23f'], 14, 5, 0.07, 0.4, 8);
      sound.play('enemyDie', { volume: 0.5, rate: 1.3, at: ev.at, listener: ear });
      break;
    case 'rangeDone': {
      const { best, record } = bestOf(save.rangeBest, ev.time);
      save.rangeBest = best;
      let extra = record ? 'A NEW BEST' : `BEST ${best.toFixed(2)}s`;
      let pay = 0;
      if (!save.met.includes('rangeClear')) {
        // The first clear: Rivet's bolts
        save.met.push('rangeClear');
        pay += RANGE.firstClear;
      }
      // Each time beaten the first time pays too (beating silver pays bronze's, if it's not been had)
      const got = medalFor(ev.time);
      for (const m of RANGE.medals) {
        if (!got || m.time < got.time || save.met.includes(`range-${m.id}`)) return true;
        save.met.push(`range-${m.id}`);
        pay += m.bolts;
      }
      if (pay) {
        save.bolts += pay;
        extra += ` · +${pay} BOLTS`;
      }
      storeSave(save);
      setRangeHold(5); // the clock stays up a while, stopped
      hud.say(`${ev.time.toFixed(2)}s`, 3);
      hud.note(got ? `RANGE CLEAR · ${got.name}` : 'RANGE CLEAR', extra, 5, got?.colour ?? '#ffd23f');
      sound.play('checkpoint', { volume: 0.8 });
      break;
    }
    case 'seek':
      seekCue(ev, ear);
      break;
    case 'ball':
      ballCue(ev, ear);
      break;
    case 'rangeOut':
      setRangeHold(3);
      hud.say('TIME', 2);
      sound.play('die', { volume: 0.4 });
      break;
    case 'boltsGot':
      // Bolts for Rivet's bench (kept at once: a retry doesn't lose them)
      save.bolts += ev.n;
      storeSave(save);
      sound.play('pickup', { volume: 0.35, rate: 1.6 + Math.random() * 0.2 });
      particles.burst(ev.at, ['#e8c060', '#fff6c0'], ev.n > 3 ? 24 : 5, 2.5, 0.05, 0.4, 4);
      break;
    default: return false;
  }
  return true;
}
