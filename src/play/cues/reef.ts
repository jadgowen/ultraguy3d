// Under water: the reef and what swims in it, shield cores, and FACE.
import { cardFrom } from '../cards';
import { CORE, type SimEvent } from '../../game/sim';
import { CORE_BROKEN, MISSION3 } from '../../story/script';
import { TOOLS } from '../../game/tools';
import { rumble } from '../../gamepad';
import { WATER, ZAP, airBursts, dialogue, hero, hud, impacts, input, particles, sound, speedLines, view } from '../stage';
import { faceMesh, said, shaking, sim, undersea } from '../load';
import type { Heard } from './heard';

/** The Aegis Shell breaking: a hitch in time this long (s). */
const SHELL_BREAK_STOP = 0.06;

/** Skins, cores and FACE. */
export function reefCues(ev: SimEvent, { ear }: Heard): boolean {
  switch (ev.type) {
    case 'strikeMarked': particles.burst({ ...ev.at, y: ev.at.y + 0.1 }, ZAP, 6, 2, 0.05, 0.3, 0); break;
    case 'splash':
      particles.burst(ev.at, WATER, 14, 4, 0.07, 0.5, 8);
      sound.play('splash', { volume: 0.5 });
      break;
    case 'swim': {
      const jet = ev.what === 'jet', at = { x: ev.at.x, y: ev.at.y + 0.6, z: ev.at.z };
      particles.burst(at, WATER, jet ? 26 : 5, jet ? 5 : 1.6, jet ? 0.08 : 0.06, jet ? 0.7 : 0.6, -3);
      sound.play(jet ? 'whoosh' : 'bubble', { volume: jet ? 0.65 : 0.22, rate: jet ? 0.7 : 0.75 + Math.random() * 0.2 });
      if (jet) {
        view.dashKick = Math.max(view.dashKick, 9);
        speedLines.burst(0.7);
        rumble(input.padDevice, 120, 0.3, 0.5);
      }
      break;
    }
    case 'skin':
      // One of FACE's, letting go: hexes, and the dark behind it
      particles.burst(ev.at, ['#5fe0ff', '#bff4ff', '#ffffff'], 60, 9, 0.12, 1, 0);
      sound.play('crumble', { volume: 0.9, rate: 1.5, at: ev.at, listener: ear, reach: 30 });
      sound.play('glitch', { volume: 0.5, rate: 1.3 });
      if (ev.group === 'skin1') dialogue.radio(MISSION3.opened, true);
      break;
    case 'deep': {
      const near = Math.max(0, 1 - Math.hypot(ev.at.x - ear.x, ev.at.y - ear.y, ev.at.z - ear.z) / 50);
      if (ev.what === 'wake') {
        sound.synth('bay', { volume: 1, rate: 0.5, at: ev.at, listener: ear, reach: 30 });
        sound.play('die', { volume: 0.7, rate: 0.35 });
        view.shake = Math.max(view.shake, 0.5);
        rumble(input.padDevice, 700, 0.9, 0.7);
        hud.note('LURE', 'that was never a pylon · swim', 3, '#c8ff4a');
        dialogue.radio(MISSION3.lure, true);
      } else if (ev.what === 'bite') {
        sound.play('punch', { volume: 1, rate: 0.6 });
        view.shake = Math.max(view.shake, 0.5);
        rumble(input.padDevice, 300, 1, 0.7);
      } else if (ev.what === 'hall') dialogue.radio(MISSION3.charge, true);
      else if (ev.what === 'aim') sound.synth('whistle', { volume: 0.5, rate: 0.5, at: ev.at, listener: ear, reach: 40 });
      else if (ev.what === 'charge') {
        sound.synth('bay', { volume: 1, rate: 0.8, at: ev.at, listener: ear, reach: 40 });
        sound.play('whoosh', { volume: 1, rate: 0.4 });
      } else if (ev.what === 'miss' || ev.what === 'gate') {
        const gate = ev.what === 'gate';
        particles.burst(ev.at, gate ? ['#ffb84a', '#ffe8b0', '#ffffff'] : ['#7c93a0', '#c8b48a', '#ffffff'], 50, 10, 0.14, 0.9, 2);
        sound.play('explode', { volume: 1, rate: gate ? 0.6 : 0.45, at: ev.at, listener: ear, reach: 40 });
        if (gate) {
          sound.play('crumble', { volume: 0.9, rate: 1.3 });
          undersea?.struck();
          hud.say(sim.deep!.lure!.hits === 1 ? "THE GATE'S CRACKED" : 'ONE MORE', 1.6);
        } else if (!said.has('miss')) {
          said.add('miss');
          dialogue.radio(MISSION3.miss, true);
        }
        view.shake = Math.max(view.shake, 0.2 + near * 0.5);
        rumble(input.padDevice, 350, 0.9, 0.5);
      } else if (ev.what === 'stuck') {
        cardFrom('lure', true);
        particles.burst(ev.at, ['#ffb84a', '#ffe8b0', '#5fe0ff', '#ffffff'], 120, 14, 0.16, 1.4, 2);
        sound.play('explode', { volume: 1, rate: 0.4 });
        sound.play('crumble', { volume: 1, rate: 0.8 });
        view.shake = Math.max(view.shake, 0.8);
        view.hitStop = Math.max(view.hitStop, 0.08);
        rumble(input.padDevice, 600, 1, 0.8);
        dialogue.radio(MISSION3.stuck, true);
      } else if (ev.what === 'flood') {
        sound.synth('rumble', { volume: 1 });
        sound.play('splash', { volume: 1, rate: 0.35 });
        view.shake = Math.max(view.shake, 0.6);
        rumble(input.padDevice, 900, 0.8, 0.6);
        dialogue.radio(MISSION3.flood, true);
      } else if (ev.what === 'full') sound.play('splash', { volume: 0.8, rate: 0.5 });
      break;
    }
    case 'bubbleBurst':
      particles.burst(ev.at, WATER, 12, 5, 0.07, 0.35, 0);
      sound.play('bubble', { volume: 0.7, rate: 0.8, at: ev.at, listener: ear });
      break;
    case 'looseShake':
      shaking.set(ev.group, sim.time + 1);
      particles.burst(ev.at, ['#ff3048', '#ffffff'], 8, 3, 0.05, 0.3, 4);
      sound.play('punchBlock', { volume: 0.6, rate: 0.7, at: ev.at, listener: ear });
      break;
    case 'slice':
      sound.play('whoosh', { volume: 0.7, rate: ev.runs ? 0.55 : 0.85, at: ev.at, listener: ear });
      if (!ev.runs) sound.synth('clang', { volume: 0.25, at: ev.at, listener: ear });
      break;
    case 'coreHit':
      particles.burst(ev.at, ['#5fe0ff', '#ffffff'], 8, 4, 0.06, 0.3, 0);
      sound.play('deflect', { volume: 0.6, rate: 1.5 + (CORE.hp - ev.left) * 0.15, at: ev.at, listener: ear });
      break;
    case 'coreBroken':
      // Shattered: crystal flying, a flash, a crack of glass
      particles.burst(ev.at, ['#5fe0ff', '#ffffff', '#bff4ff', '#2a3a44'], 40, 7, 0.1, 0.9, 2);
      impacts.spawn(ev.at, '#5fe0ff');
      sound.play('crumble', { volume: 0.8, rate: 1.4, at: ev.at, listener: ear });
      sound.play('glitch', { volume: 0.4, rate: 1.6 });
      view.shake = Math.max(view.shake, 0.15);
      hud.say(`PYLON DOWN ${ev.broken}/${ev.total}`, 1.4);
      if (sim.deep?.spec.skins.some((k) => k.core === ev.index)) break; // (what it was holding shut says more)
      dialogue.radio(sim.coresStanding === 0 && sim.coresLost === 0 ? MISSION3.all : CORE_BROKEN[Math.floor(Math.random() * CORE_BROKEN.length)]);
      break;
    case 'coreLost':
      particles.burst(ev.at, ['#5fe0ff', '#1a2440', '#ffffff'], 16, 4, 0.08, 0.5, 0);
      sound.play('enemyDie', { volume: 0.7, rate: 1.3, at: ev.at, listener: ear });
      hud.say('A CORE WAS TAKEN', 1.6);
      dialogue.radio(MISSION3.lost);
      break;
    case 'panelHit':
      particles.burst(ev.at, ['#5fe0ff', '#ffffff'], 6, 4, 0.05, 0.2, 0);
      sound.play('deflect', { volume: 0.45, rate: 1.3, at: ev.at, listener: ear });
      faceMesh.flash(ev.at);
      break;
    case 'panelBroke':
      particles.burst(ev.at, ['#5fe0ff', '#bff4ff', '#ffffff'], 18, 7, 0.08, 0.5, 2);
      sound.play('punchBlock', { volume: 0.7, rate: 1.2, at: ev.at, listener: ear });
      if (!said.has('hint')) {
        said.add('hint');
        dialogue.radio(MISSION3.hint);
      }
      break;
    case 'podLaunch':
      particles.burst(ev.from, ['#5fe0ff', '#ffffff'], 6, 5, 0.06, 0.3, 0);
      sound.play('whoosh', { volume: 0.5, rate: 1.4, at: ev.from, listener: ear });
      break;
    case 'podLatched':
      particles.burst(ev.at, ['#5fe0ff', '#9ab8c4'], 8, 3, 0.05, 0.3, 0);
      sound.play('land', { volume: 0.5, rate: 1.6, at: ev.at, listener: ear });
      if (!said.has('pods') && !sim.boss?.face?.fortified) {
        said.add('pods');
        dialogue.radio(MISSION3.pods, true);
      }
      break;
    case 'podAim':
      sound.play('ready', { volume: 0.35, rate: 1.8, at: ev.at, listener: ear });
      break;
    case 'podPopped':
      particles.burst(ev.at, ev.anchor ? ['#ffd060', '#ffffff', '#8a5a00'] : ['#5fe0ff', '#ffffff', '#2a3a44'], ev.anchor ? 22 : 12, ev.anchor ? 6 : 4, 0.07, 0.5, 2);
      sound.play(ev.anchor ? 'explode' : 'enemyDie', { volume: ev.anchor ? 0.7 : 0.55, rate: ev.anchor ? 1.2 : 1.5, at: ev.at, listener: ear });
      if (ev.anchor && ev.left > 0) hud.say(`${ev.left} ANCHOR${ev.left > 1 ? 'S' : ''} LEFT`, 1.2);
      break;
    case 'faceFortify':
      particles.burst(ev.at, ['#ffd060', '#ffffff'], 30, 7, 0.08, 0.6, 0);
      sound.play('glitch', { volume: 0.7, rate: 0.7, at: ev.at, listener: ear });
      view.shake = Math.max(view.shake, 0.25);
      hud.note('FORTIFIED', 'shoot down its anchors', 2, '#ffd060');
      if (!said.has('fortify')) {
        said.add('fortify');
        dialogue.radio([...MISSION3.half, ...MISSION3.anchors], true);
      } else dialogue.radio(MISSION3.again, true);
      break;
    case 'faceBurst':
      particles.burst(ev.at, ['#ffd060', '#5fe0ff', '#ffffff'], 50, 10, 0.1, 0.8, 3);
      sound.play('explode', { volume: 0.9, rate: 0.8, at: ev.at, listener: ear });
      view.shake = Math.max(view.shake, 0.5);
      hud.note('EXPOSED', '', 1.4, '#5fe0ff');
      if (!said.has('burst')) {
        said.add('burst');
        dialogue.radio(MISSION3.burst, true);
      }
      break;
    case 'faceCue': {
      const w = ev.what, hot = ['#ff5a3a', '#ffb08a', '#ffffff'];
      if (w === 'tuck') {
        sound.synth('clang', { volume: 0.7, rate: 0.6, at: ev.at, listener: ear, reach: 20 });
        if (!said.has('roll')) {
          said.add('roll');
          dialogue.radio(MISSION3.roll, true);
        }
      } else if (w === 'roll') sound.synth('rumble', { volume: 0.8, at: ev.at, listener: ear, reach: 20 });
      else if (w === 'bounce') {
        particles.burst(ev.at, hot, 18, 7, 0.09, 0.5, 4);
        sound.play('land', { volume: 1, rate: 0.5, at: ev.at, listener: ear, reach: 20 });
        view.shake = Math.max(view.shake, 0.25);
      } else if (w === 'crack') {
        particles.burst(ev.at, ['#5fe0ff', '#bff4ff', '#ffffff'], 70, 12, 0.13, 1, 4);
        sound.play('crumble', { volume: 1, rate: 0.8 });
        sound.synth('clang', { volume: 0.9 });
        view.shake = Math.max(view.shake, 0.6);
        view.hitStop = Math.max(view.hitStop, 0.07);
        rumble(input.padDevice, 350, 0.9, 0.7);
        hud.note('CRACKED OPEN', '', 1.4, '#5fe0ff');
        if (!said.has('cracked')) {
          said.add('cracked');
          dialogue.radio(MISSION3.cracked, true);
        }
      } else if (w === 'mask') {
        sound.play('glitch', { volume: 0.9, rate: 0.5 });
        sound.synth('rumble', { volume: 1 });
        particles.burst(ev.at, hot, 60, 12, 0.12, 1, 0);
        view.shake = Math.max(view.shake, 0.4);
        dialogue.radio(MISSION3.mask, true);
      } else if (w === 'made') {
        sound.synth('horn', { volume: 0.8, rate: 0.6 });
        view.shake = Math.max(view.shake, 0.5);
        hud.note('THE MASK', 'through the gap · then its mouth', 2.6, '#ff6a3a');
      } else if (w === 'aim') sound.play('ready', { volume: 0.7, rate: 0.6 });
      else if (w === 'press') sound.play('whoosh', { volume: 1, rate: 0.45 });
      else if (w === 'pressed') {
        sound.play('whoosh', { volume: 0.7, rate: 1.5 });
        speedLines.burst(0.5);
      } else if (w === 'shout') {
        sound.synth('bay', { volume: 0.9, rate: 0.9, at: ev.at, listener: ear, reach: 30 });
        view.shake = Math.max(view.shake, 0.35);
        if (!said.has('shout')) {
          said.add('shout');
          dialogue.radio(MISSION3.shout, true);
        }
      } else if (w === 'fan') sound.play('enemyShot', { volume: 0.9, rate: 0.6, at: ev.at, listener: ear, reach: 20 });
      else sound.synth('clang', { volume: 0.5, rate: 0.7, at: ev.at, listener: ear, reach: 20 });
      break;
    }
    case 'faceScan':
      sound.play('ready', { volume: 0.6, rate: 0.7, at: ev.at, listener: ear });
      if (!said.has('scan')) {
        said.add('scan');
        dialogue.radio(MISSION3.scan, true);
      }
      break;
    case 'faceSweep':
      sound.play('zap', { volume: 0.7, rate: 1.4, at: ev.at, listener: ear });
      break;
    case 'faceScanHit':
      particles.burst(ev.at, ['#e8ffff', '#5fe0ff'], 12, 5, 0.06, 0.4, 0);
      break;
    case 'facePulse':
      particles.burst(ev.at, ['#5fe0ff', '#ffffff'], 20, 6, 0.08, 0.4, 0);
      sound.play('zap', { volume: 0.7, rate: 0.6, at: ev.at, listener: ear });
      view.shake = Math.max(view.shake, 0.15);
      break;
    case 'shellHit': {
      hud.flashHurt();
      sound.play(ev.broke ? 'punchBlock' : 'deflect', { volume: 0.6, rate: 1.4 });
      hero.shellHit(ev.broke);
      // It takes it: a ring of the shell's light bursts out round him, sparks thrown off it, a deep clang under
      // the deflect, a jolt. It breaks: shards of it fly, a crash, a hitch in time, a harder jolt and rumble
      const c = sim.chest();
      if (ev.broke) {
        hud.note('SHELL DOWN', '', 0.8, '#5fe0ff');
        particles.burst(c, ['#ff6a7a', '#5fe0ff', '#ffffff'], 30, 7, 0.08, 0.5, 8);
        sound.play('crumble', { volume: 0.5, rate: 1.6 });
        sound.play('glitch', { volume: 0.35, rate: 1.2 });
        view.hitStop = Math.max(view.hitStop, SHELL_BREAK_STOP);
        view.shake = Math.max(view.shake, 0.14);
        rumble(input.padDevice, 220, 0.8, 0.6);
      } else {
        airBursts.start(c, { colour: TOOLS.aegisShell.colour, reach: 2, jet: false });
        particles.burst(c, [TOOLS.aegisShell.colour, '#ffffff'], 14, 5, 0.05, 0.25, 0);
        sound.play('punchBlock', { volume: 0.4, rate: 0.75 });
        view.shake = Math.max(view.shake, 0.06);
        rumble(input.padDevice, 90, 0.3, 0.4);
      }
      break;
    }
    case 'shellFull':
      // Whole again: a ring of its light sweeps up round him, a chime with a hum under it
      hero.shellFull();
      airBursts.start({ ...sim.player.pos, y: sim.player.pos.y + 0.1 }, { colour: TOOLS.aegisShell.colour, reach: 1.6, jet: false });
      sound.play('checkpoint', { volume: 0.4, rate: 1.4 });
      sound.play('chargeShot', { volume: 0.2, rate: 1.7 });
      rumble(input.padDevice, 60, 0.1, 0.2);
      break;
    default: return false;
  }
  return true;
}
