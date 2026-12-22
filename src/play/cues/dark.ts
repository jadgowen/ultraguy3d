// The dark: RAY's lighthouse and FOG's marsh, lanterns, fuses and eyes.
import { type SimEvent } from '../../game/sim';
import { type RayCue } from '../../game/ray';
import { type FogCue } from '../../game/fog';
import type { GlowCue } from '../../game/glow';
import { MISSION4, MISSION5 } from '../../story/script';
import { TOOLS } from '../../game/tools';
import type { Vec3 } from '../../game/collision';
import { rumble } from '../../gamepad';
import { airBursts, dialogue, hero, hud, impacts, input, particles, sound, speedLines, view } from '../stage';
import { enemyMeshes, fogMesh, rayMesh, said, sayOnce, sim } from '../load';
import { bossBlow } from './blows';
import type { Heard } from './heard';

/** The Ray Line biting: its ring's reach (m), the view widened as it pulls you (degrees), the hitch as it yanks a
 *  machine (s). */
const LINE_BITE = { reach: 1.5, fov: 8, yankStop: 0.05 };

/** What the marsh does: its lanterns, its embers, its lures, the dark, the bell, and what comes when it's rung. */
function glowCue(what: GlowCue, at: Vec3, ear: Vec3): void {
  const from = { at, listener: ear, facing: sim.player.yaw, reach: 16 }, AMBER = ['#fff3b0', '#ffb060', '#ffffff'], PALE = ['#ffffff', '#d8e8e0', '#9fb8a8'];
  switch (what) {
    case 'lit':
      particles.burst(at, AMBER, 18, 4, 0.07, 0.5, -2);
      sound.play('zap', { volume: 0.5, rate: 0.7, ...from });
      sound.play('checkpoint', { volume: 0.35, rate: 0.85 });
      sayOnce('marshLit', MISSION5.lit);
      break;
    case 'low': sound.play('wind', { volume: 0.35, rate: 1.5, ...from }); sayOnce('marshLow', MISSION5.low); break;
    case 'out': particles.burst(at, ['#8a8a80', '#d8e8e0'], 10, 2, 0.08, 0.8, -1); sound.play('bubble', { volume: 0.6, rate: 0.5, ...from }); break;
    case 'ember':
      particles.burst(at, AMBER, 26, 4, 0.07, 0.6, -3);
      sound.play('checkpoint', { volume: 0.5, rate: 1.4 });
      sound.play('zap', { volume: 0.4, rate: 0.5 });
      sayOnce('ember', MISSION5.ember);
      break;
    case 'emberOut': particles.burst(at, ['#8a8a80', '#ffb060'], 10, 2, 0.06, 0.6, -1); sound.play('bubble', { volume: 0.6, rate: 0.6 }); break;
    case 'bite':
      particles.burst(at, [...PALE, '#96ffd7'], 34, 7, 0.12, 0.7, 2);
      sound.play('punch', { volume: 1, rate: 0.6 });
      sound.play('wind', { volume: 1, rate: 1.5 });
      view.shake = Math.max(view.shake, 0.4);
      sayOnce('lureBite', MISSION5.bite);
      break;
    case 'pop': particles.burst(at, ['#96ffd7', '#ffffff', '#3cc8aa'], 24, 6, 0.09, 0.6, 1); sound.synth('pop', { volume: 0.9, at, listener: ear }); break;
    case 'half': sound.play('wind', { volume: 0.7, rate: 0.55 }); sayOnce('dark', MISSION5.dark); break;
    case 'taken':
      particles.burst(at, PALE, 30, 5, 0.12, 0.7, 0);
      sound.play('wind', { volume: 1, rate: 1.3 });
      sound.play('punch', { volume: 0.8, rate: 0.5 });
      view.shake = Math.max(view.shake, 0.4);
      break;
    case 'bell':
      hud.say('THE BELL', 2);
      for (const [r, v] of [[0.32, 1], [0.48, 0.6], [0.64, 0.4]]) sound.play('checkpoint', { volume: v, rate: r });
      sound.synth('clang', { volume: 0.8 });
      airBursts.start(at, { colour: '#ffd890', reach: 16, jet: false });
      view.shake = Math.max(view.shake, 0.3);
      sayOnce('bell', MISSION5.bell);
      break;
    case 'chase':
      hud.say('RUN!', 1.6);
      sound.play('wind', { volume: 1, rate: 0.4 });
      sound.synth('horn', { volume: 0.6 });
      view.shake = Math.max(view.shake, 0.35);
      sayOnce('chase', MISSION5.chase);
      break;
    case 'caught': particles.burst(at, PALE, 40, 7, 0.14, 0.8, 0); sound.play('punch', { volume: 1, rate: 0.5 }); view.shake = Math.max(view.shake, 0.5); break;
    case 'away': sound.play('wind', { volume: 0.7, rate: 0.7 }); sayOnce('away', MISSION5.away); break;
  }
}

/** What FOG does in its grove. */
function fogCue(what: FogCue, at: Vec3, ear: Vec3): void {
  const from = { at, listener: ear, facing: sim.player.yaw, reach: 18 }, PALE = ['#ffffff', '#d8e8e0', '#9fb8a8'];
  switch (what) {
    case 'warn': sound.play('wind', { volume: 0.8, rate: 1.6, ...from }); sayOnce('fogRush', MISSION5.rush); break;
    case 'rush': sound.play('whoosh', { volume: 1, rate: 0.6, ...from }); break;
    case 'snuffing': sound.play('wind', { volume: 0.6, rate: 0.7, ...from }); sayOnce('fogSnuff', MISSION5.snuff); break;
    case 'snuffed': case 'lampOut': particles.burst(at, ['#8a8a80', '#d8e8e0'], 10, 2, 0.08, 0.8, -1); sound.play('bubble', { volume: 0.6, rate: 0.5, ...from }); break;
    case 'mist': sound.play('wind', { volume: 0.7, rate: 1.1, ...from }); break;
    case 'solid':
      // In the light: there it is
      particles.burst({ x: at.x, y: at.y + 1.6, z: at.z }, ['#ffffff', '#ffb060'], 12, 3, 0.07, 0.4, 0);
      sound.play('select', { volume: 0.5, rate: 0.6, ...from });
      break;
    case 'down':
      hud.say('GOT IT!', 1);
      particles.burst(at, [...PALE, '#ff4a3a'], 34, 7, 0.1, 0.7, 2);
      sound.play('weakHit', { volume: 1, rate: 0.7 });
      sound.play('pip_startle', { volume: 0.7, ...from });
      view.hitStop = Math.max(view.hitStop, 0.09);
      view.shake = Math.max(view.shake, 0.3);
      break;
    case 'act2': sound.play('wind', { volume: 1, rate: 0.35 }); dialogue.radio(MISSION5.act2, true); view.shake = Math.max(view.shake, 0.4); break;
    case 'risen':
      sound.synth('rumble', { volume: 1 });
      sound.synth('horn', { volume: 0.7 });
      particles.burst(at, PALE, 60, 12, 0.25, 1.4, -2);
      view.shake = Math.max(view.shake, 0.7);
      rumble(input.padDevice, 700, 0.8, 0.6);
      break;
    case 'over': sound.play('whoosh', { volume: 0.7, rate: 0.4, ...from }); sayOnce('fogHands', MISSION5.hands); break;
    case 'slam': bossBlow(at, { power: 1, colour: '#e8f4ec' }); break;
    case 'handUp': sound.play('whoosh', { volume: 0.5, rate: 0.5, ...from }); break;
    case 'handBroke':
      particles.burst(at, [...PALE, '#ffb060'], 44, 9, 0.14, 0.9, 3);
      sound.play('explode', { volume: 0.7, rate: 0.8, ...from });
      view.hitStop = Math.max(view.hitStop, 0.08);
      view.shake = Math.max(view.shake, 0.35);
      break;
    case 'slump':
      hud.say("IT'S DOWN!", 1.6);
      sound.synth('rumble', { volume: 1 });
      sound.play('pip_startle', { volume: 1 });
      view.shake = Math.max(view.shake, 0.6);
      sayOnce('fogSlump', MISSION5.slump);
      break;
    case 'sweepWarn': hud.say('JUMP IT', 1.1); sound.play('wind', { volume: 0.8, rate: 0.8 }); break;
    case 'sweep': sound.play('whoosh', { volume: 1, rate: 0.35 }); view.shake = Math.max(view.shake, 0.2); break;
    case 'in': hud.say('BEHIND A STONE!', 1.4); sound.play('wind', { volume: 1, rate: 0.45 }); sayOnce('fogGale', MISSION5.gale); break;
    case 'gale': sound.play('wind', { volume: 1, rate: 0.9 }); sound.synth('rumble', { volume: 0.7 }); view.shake = Math.max(view.shake, 0.35); break;
    case 'galeEnd': sound.play('wind', { volume: 0.4, rate: 1.4 }); break;
    case 'act3': sound.play('wind', { volume: 1, rate: 0.5 }); sound.play('pip_startle', { volume: 1.2 }); dialogue.radio(MISSION5.act3, true); break;
    case 'shape': sound.play('whoosh', { volume: 0.7, rate: 0.9, ...from }); break;
    case 'shapePop': particles.burst(at, ['#9fb0b0', '#dfe8e2', '#6f7f80'], 26, 6, 0.1, 0.6, 1); sound.synth('pop', { volume: 0.8, at, listener: ear }); sayOnce('fogShape', MISSION5.shape); break;
    case 'bite':
      hud.say('PIP BIT IT!', 1.4);
      particles.burst(at, ['#ff4a3a', '#ffffff', '#ffb0a0'], 34, 7, 0.09, 0.7, 0);
      sound.play('pip_startle', { volume: 1.3, ...from });
      sound.play('weakHit', { volume: 1, rate: 0.8 });
      view.hitStop = Math.max(view.hitStop, 0.08);
      break;
    case 'last': hud.say('CATCH IT!', 1.8); sound.play('wind', { volume: 1, rate: 1.4 }); dialogue.radio(MISSION5.last, true); break;
    case 'freed':
      hud.say('GOT YOU!', 2);
      particles.burst(at, ['#ff4a3a', '#ffffff', '#9af0e0', '#ffd890'], 70, 10, 0.12, 1.2, 1);
      airBursts.start(at, { colour: '#ffffff', reach: 14, jet: false });
      sound.play('explode', { volume: 0.7, rate: 0.5 });
      sound.play('pip_startle', { volume: 1.4 });
      view.hitStop = Math.max(view.hitStop, 0.16);
      view.shake = Math.max(view.shake, 0.6);
      rumble(input.padDevice, 500, 0.9, 0.7);
      break;
    case 'rise': particles.burst(at, PALE, 40, 6, 0.12, 0.9, -3); sound.play('wind', { volume: 0.8, rate: 0.5 }); view.shake = Math.max(view.shake, 0.25); break;
    case 'gone': particles.burst(at, PALE, 14, 3, 0.1, 0.6, -1); sound.play('wind', { volume: 0.5, rate: 1, ...from }); break;
  }
}

/** RAY did something (src/game/ray.ts): how it sounds, what you see, what Rivet makes of it the first time. */
function rayCue(what: RayCue, at: Vec3, ear: Vec3): void {
  const from = { at, listener: ear };
  const GOLDS = ['#ffffff', '#ffcf3a', '#ff8a3a'];
  switch (what) {
    case 'rise': sound.play('wind', { volume: 0.8, rate: 0.6 }); sound.play('chargeShot', { volume: 0.6, rate: 0.25 }); break;
    case 'open': sound.play('door', { volume: 0.7, rate: 0.7, ...from }); sound.play('select', { volume: 0.6, rate: 0.5, ...from }); break;
    case 'lock': sound.play('select', { volume: 1, rate: 1.7, ...from }); break;
    case 'blink':
      hud.say('IT BLINKED!', 1);
      particles.burst(at, GOLDS, 30, 7, 0.1, 0.6, 3);
      sound.play('weakHit', { volume: 1, rate: 0.7, ...from });
      view.hitStop = Math.max(view.hitStop, 0.09);
      view.shake = Math.max(view.shake, 0.3);
      break;
    case 'arms': sound.play('chargeShot', { volume: 0.9, rate: 0.4, ...from }); sayOnce('rayArms', MISSION4.arms); break;
    case 'armsEnd': sound.play('door', { volume: 0.5, rate: 0.9, ...from }); break;
    case 'tick':
      sound.play('select', { volume: 1, rate: 0.7 + 0.35 * (sim.boss?.ray?.ticks ?? 1) });
      if (sim.boss?.ray?.ticks === 1) hud.say('LOOK AWAY!', 1.4);
      sayOnce('rayFlash', MISSION4.flash);
      break;
    case 'flash':
      sound.play('zap', { volume: 1, rate: 0.35 });
      sound.play('explode', { volume: 0.7, rate: 1.6, ...from });
      particles.burst(at, ['#ffffff', '#fff6d8'], 50, 14, 0.1, 0.5, 0);
      view.rayWhite = Math.max(view.rayWhite, 0.35);
      view.shake = Math.max(view.shake, 0.3);
      break;
    case 'dazzled': view.rayWhite = 1; sayOnce('rayDazzled', MISSION4.dazzled); break;
    case 'looked': break;
    case 'sun': sound.play('chargeShot', { volume: 0.7, rate: 1.1, ...from }); if (sim.tools.has('edgeBlade')) sayOnce('raySuns', MISSION4.suns); break;
    case 'sunBack':
      particles.burst(at, GOLDS, 46, 9, 0.12, 0.8, 2);
      sound.play('explode', { volume: 1, rate: 0.8, ...from });
      sound.play('weakHit', { volume: 1, rate: 0.6, ...from });
      hud.say('RIGHT IN THE EYE!', 1.1);
      view.hitStop = Math.max(view.hitStop, 0.12);
      view.shake = Math.max(view.shake, 0.45);
      rumble(input.padDevice, 260, 0.6, 0.6);
      break;
    case 'act2': sound.play('chargeShot', { volume: 1, rate: 0.3 }); sound.play('glitch', { volume: 0.6, rate: 0.5 }); view.shake = Math.max(view.shake, 0.3); dialogue.radio(said.has('rayAct2') ? MISSION4.act2.slice(0, 1) : MISSION4.act2, true); said.add('rayAct2'); break;
    case 'dark': sound.play('door', { volume: 1, rate: 0.4 }); sound.play('zap', { volume: 0.8, rate: 0.3 }); hud.note('LIGHTS OUT', 'stay out of its light · get close behind it · hit it hard', 4, '#9fc4ff'); break;
    case 'act3': sound.play('chargeShot', { volume: 1, rate: 0.3 }); view.shake = Math.max(view.shake, 0.4); dialogue.radio(MISSION4.act3, true); break;
    case 'light': view.rayWhite = 0.7; sound.play('explode', { volume: 1, rate: 0.6 }); hud.say('WHITE HOT', 1.4); view.shake = Math.max(view.shake, 0.5); break;
    case 'hunt': case 'copies': break;
    case 'fade': sound.play('whoosh', { volume: 0.6, rate: 0.6, ...from }); particles.burst(at, ['#ffcf3a', '#9fc4ff'], 16, 3, 0.07, 0.6, 0); break;
    case 'seen': sound.play('zap', { volume: 0.8, rate: 0.5 }); hud.say('SEEN!', 0.9); sayOnce('raySeen', MISSION4.seen); break;
    case 'ambush':
      hud.say('AMBUSH!', 1.1);
      particles.burst(at, GOLDS, 46, 9, 0.12, 0.7, 2);
      sound.play('weakHit', { volume: 1, rate: 0.55, ...from });
      sound.play('punch', { volume: 1, rate: 0.6 });
      view.hitStop = Math.max(view.hitStop, 0.13);
      view.shake = Math.max(view.shake, 0.4);
      rumble(input.padDevice, 260, 0.7, 0.6);
      sayOnce('rayAmbush', MISSION4.ambush);
      break;
    case 'pop': sound.synth('pop', { volume: 0.9, ...from }); particles.burst(at, ['#c8d8ff', '#ffffff'], 26, 5, 0.09, 0.6, 0); hud.say('JUST A REFLECTION', 0.9); break;
    case 'last': sound.play('chargeShot', { volume: 1, rate: 0.22 }); hud.note('SEND IT BACK', sim.tools.has('edgeBlade') ? 'swing the Edge Blade as it reaches you' : 'an Ultra Blast as it reaches you', 5, '#ffcf3a'); dialogue.radio(MISSION4.last, true); break;
    case 'lastSun': sound.play('chargeShot', { volume: 1, rate: 0.6, ...from }); break;
    case 'lastSent':
      particles.burst(at, GOLDS, 34, 9, 0.1, 0.5, 0);
      sound.play('deflect', { volume: 1, rate: 0.8 + 0.2 * (sim.boss?.ray?.sent ?? 1) });
      sound.synth('clang', { volume: 1 });
      view.hitStop = Math.max(view.hitStop, 0.1);
      view.shake = Math.max(view.shake, 0.3);
      rumble(input.padDevice, 160, 0.6, 0.7);
      break;
    case 'lastBack': sound.play('deflect', { volume: 0.9, rate: 0.6, ...from }); break;
    case 'lastHit': particles.burst(at, GOLDS, 40, 8, 0.12, 0.6, 0); sound.play('explode', { volume: 0.8 }); break;
  }
}

/** Being seen, and seeing. */
export function darkCues(ev: SimEvent, { ear }: Heard): boolean {
  switch (ev.type) {
    case 'spotted':
      sound.play('select', { volume: 0.9, rate: 0.6 });
      rumble(input.padDevice, 120, 0.4, 0.2);
      if (!said.has('spotted')) {
        said.add('spotted');
        dialogue.radio(MISSION4.spotted);
      }
      break;
    case 'alarm':
      if (!ev.woke.length) break;
      sound.play('zap', { volume: 0.8, rate: 0.35 });
      sound.play('select', { volume: 0.7, rate: 0.45 });
      hud.say('ALARM!', 1.2);
      for (const at of ev.woke) particles.burst(at, ['#ff3b3b', '#ffcf3a', '#ffffff'], 14, 5, 0.08, 0.5, 2);
      if (!said.has('alarm')) {
        said.add('alarm');
        dialogue.radio(MISSION4.alarm, true);
      }
      break;
    case 'unseen':
      if (!said.has('unseen') && said.has('spotted')) {
        said.add('unseen');
        dialogue.radio(MISSION4.unseen);
      }
      break;
    case 'snipe':
      rayMesh.snipe(ev.from, ev.to);
      particles.burst(ev.to, ['#ffffff', '#ffcf3a', '#ff8a3a'], 16, 7, 0.08, 0.4, 2);
      view.rayWhite = Math.max(view.rayWhite, ev.hit ? 0.3 : 0);
      sound.play('zap', { volume: 1, rate: 0.5 });
      sound.play('chargeShot', { volume: 0.7, rate: 0.7, at: ev.from, listener: ear });
      view.shake = Math.max(view.shake, ev.hit ? 0.4 : 0.15);
      if (ev.hit && !said.has('hit')) {
        said.add('hit');
        dialogue.radio(MISSION4.hit);
      }
      break;
    case 'greatEye':
      if (ev.what === 'shut') { sound.play('door', { volume: 0.35, rate: 0.8 }); break; }
      if (ev.what === 'open') {
        sound.play('chargeShot', { volume: 0.9, rate: 0.4 });
        sound.play('wind', { volume: 0.5, rate: 1.7 });
        view.shake = Math.max(view.shake, 0.12);
      } else sound.play('select', { volume: 0.8, rate: 0.7 + 0.3 * (sim.watching?.eye?.ticks ?? 1) });
      break;
    case 'watcherHeard':
      sound.play('select', { volume: 0.8, rate: 0.9, at: ev.at, listener: ear });
      break;
    case 'watcherBroke':
      particles.burst(ev.at, ['#ffcf3a', '#ff5a3a', '#b08a3a', '#ffffff'], 34, 6, 0.1, 0.7, 6);
      impacts.spawn(ev.at, '#ffcf3a');
      sound.play('explode', { volume: 0.7, rate: 1.3, at: ev.at, listener: ear });
      sound.synth('clang', { volume: 0.7, at: ev.at, listener: ear });
      if (!ev.burnt) view.hitStop = Math.max(view.hitStop, 0.06);
      break;
    case 'fuseOut':
      particles.burst(ev.at, ['#ffffff', '#ffcf3a', '#9fd8ff'], 26, 6, 0.07, 0.6, 5);
      sound.play('zap', { volume: 0.9, rate: 0.6, at: ev.at, listener: ear });
      sound.play('door', { volume: 0.7, rate: 0.5 });
      hud.note('LIGHTS OUT', 'for a little while', 2, '#9fc4ff');
      sayOnce('fuseOut', MISSION4.fuseOut);
      break;
    case 'fuseBack':
      sound.play('zap', { volume: 0.5, rate: 1.3 });
      break;
    case 'mirrorTurned':
      sound.synth('clang', { volume: 0.5, at: ev.at, listener: ear });
      sound.play('door', { volume: 0.5, rate: 1.7, at: ev.at, listener: ear });
      particles.burst(ev.at, ['#ffffff', '#dfe8ff'], 8, 3, 0.06, 0.4, 0);
      break;
    case 'beamHome':
      particles.burst(ev.at, ['#ffffff', '#ffcf3a', '#ff8a3a'], 40, 6, 0.09, 0.8, 0);
      sound.play('checkpoint', { volume: 0.7, rate: 1.2 });
      sound.play('door', { volume: 0.9, rate: 0.6 });
      view.shake = Math.max(view.shake, 0.15);
      sayOnce('beamHome', MISSION4.beamHome);
      break;
    case 'beamBurn':
      particles.burst(ev.at, ['#fff4c8', '#ffcf3a', '#ff8a3a'], 16, 5, 0.07, 0.4, 0);
      sound.play('zap', { volume: 0.8, rate: 1.7 });
      break;
    case 'ghost':
      hud.note('UNSEEN', 'nothing caught you since the last checkpoint', 2.2, '#9fc4ff');
      sound.play('checkpoint', { volume: 0.35, rate: 1.6 });
      break;
    case 'ray':
      rayCue(ev.what, ev.at, ear);
      break;
    case 'lineFired':
      rayMesh.line(ev.from, ev.to);
      if (ev.miss || ev.yank) hero.lineFlick(ev.to);
      sound.play('whoosh', { volume: 0.8, rate: 1.4 });
      if (ev.miss) {
        particles.burst(ev.to, ['#ffcf3a', '#ffffff'], 6, 3, 0.05, 0.2, 0);
        if (!said.has('lineMiss')) {
          said.add('lineMiss');
          hud.note('NOTHING TO GRAB', 'aim at a glowing anchor or a small machine: the crosshair turns gold', 2.5, TOOLS.rayLine.colour);
        }
      } else {
        // It bites: a ring of gold bursts out where it struck, facing back along the line, sparks, a crack
        // and a punch; it pulls you (the view widens and the speed lines kick) or it yanks the machine (a jolt
        // and a hitch in time)
        sound.play('zap', { volume: 0.45, rate: 1.6 });
        sound.play('punch', { volume: ev.yank ? 0.6 : 0.35, rate: ev.yank ? 0.8 : 1.2 });
        const facing = Math.atan2(ev.to.x - ev.from.x, ev.to.z - ev.from.z);
        airBursts.start(ev.to, { colour: TOOLS.rayLine.colour, reach: LINE_BITE.reach, jet: false, facing });
        particles.burst(ev.to, ['#ffcf3a', '#ffffff', '#fff2a8'], 14, 5, 0.05, 0.25, 0);
        if (ev.yank) {
          view.hitStop = Math.max(view.hitStop, LINE_BITE.yankStop);
          view.shake = Math.max(view.shake, 0.08);
          rumble(input.padDevice, 120, 0.5, 0.6);
        } else {
          view.dashKick = Math.max(view.dashKick, LINE_BITE.fov);
          speedLines.burst(0.7);
          view.shake = Math.max(view.shake, 0.04);
          rumble(input.padDevice, 140, 0.25, 0.45);
        }
      }
      break;
    case 'lineEnd': rayMesh.line(null, null); break;
    case 'pipBeep':
      // Pip, from inside FOG: you find it by ear (and by its light, blinking through the fog)
      fogMesh.beep(ev.urgent);
      sound.play('pip_chirp', { volume: ev.urgent ? 1.6 : ev.dim ? 0.7 : 1.4, rate: ev.urgent ? 1.5 : ev.dim ? 0.85 : 1.15, at: ev.at, listener: ear, facing: sim.player.yaw, reach: 14 });
      break;
    case 'fog': fogCue(ev.what, ev.at, ear); break;
    case 'glow': glowCue(ev.what, ev.at, ear); break;
    case 'lanternLit':
      particles.burst(ev.at, ['#fff3b0', '#ffb060', '#ffffff'], 14, 4, 0.07, 0.5, -2);
      sound.play('zap', { volume: 0.5, rate: 0.7, at: ev.at, listener: ear });
      sound.play('checkpoint', { volume: 0.35, rate: 0.8 + ev.lit * 0.08 });
      break;
    case 'split':
      // A splitter broke in two: its pieces need meshes
      enemyMeshes.build(sim.enemies);
      particles.burst(ev.at, ['#ff60e0', '#7a3ad0', '#ffffff'], 18, 6, 0.08, 0.4);
      sound.synth('pop', { volume: 0.9, at: ev.at, listener: ear });
      break;
    case 'bombBoom': {
      particles.burst(ev.at, ['#ffffff', '#ffd23f', '#ff5a3c', '#3a3a30'], 26, 7, 0.12, 0.55, 4);
      sound.play('explode', { volume: 0.7, rate: 1.15, at: ev.at, listener: ear });
      const c = sim.chest();
      if (Math.hypot(c.x - ev.at.x, c.y - ev.at.y, c.z - ev.at.z) < 7) view.shake = Math.max(view.shake, 0.25);
      break;
    }
    case 'spawned':
      // It warps in (src/render/effects.ts WarpFx draws the column, and it forming inside)
      enemyMeshes.build(sim.enemies);
      particles.burst(ev.at, ['#ff3b9a', '#ffffff'], 10, 3, 0.06, 0.3, 0);
      sound.play('glitch', { volume: 0.45, rate: 1.4, at: ev.at, listener: ear });
      break;
    default: return false;
  }
  return true;
}
