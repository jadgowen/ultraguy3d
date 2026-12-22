// EDGE's streets and EDGE, VERTEX, and the blade in your own hand.
import { type SimEvent } from '../../game/sim';
import { bossCentre } from '../../game/boss';
import { MISSION1, MISSION2, MISSION4 } from '../../story/script';
import { SWEEP, wayAt } from '../../game/sweep';
import { rumble } from '../../gamepad';
import { BLADE_HIT_STOP, airBursts, arcs, arm, camera, dialogue, hud, input, particles, ricochets, settings, slashArc, sound, speedLines, view } from '../stage';
import { bossTheme, chapter, cutCity, edgeMesh, edgeParries, said, sayOnce, setEdgeParries, shaking, sim, storyMeshes } from '../load';
import type { Heard } from './heard';

/** Where a cut sweeps from: his chest in third person; in first, a little under your eye, so you see it go across. */
const slashFrom = () => (settings.thirdPerson ? sim.chest() : { x: camera.position.x, y: camera.position.y - 0.3, z: camera.position.z });

/** ...and in first person turned up to face you, with where you look. */
/** How each cut's sweep of light is turned (src/render/kit.ts has the cuts): the two diagonals, the overhead. */
const CUT_ROLL = [0.75, -0.75, Math.PI / 2];
const slashTilt = () => (settings.thirdPerson ? 0 : sim.player.pitch + 0.22);
/** The sword dash's ring of light round him: the blade's red, wide, no jet. */
const SWORD_DASH_BURST = { colour: '#ff5a6a', reach: 3, jet: false };

/** Things that cut, and VERTEX's leaps. */
export function bladeCues(ev: SimEvent, { ear }: Heard): boolean {
  switch (ev.type) {
    case 'sweepWarn':
      // The next stretch of it trembles: it's about to go
      sound.synth('rumble', { volume: 0.5 });
      for (const g of ev.groups) {
        shaking.set(g, sim.time + SWEEP.warn + 0.5);
        cutCity?.tremble(g);
      }
      if (!said.has('sweepWarn')) {
        said.add('sweepWarn');
        dialogue.radio(MISSION2.warn, true);
      }
      break;
    case 'sweepGone': {
      // Nearer, louder: a slice you feel, then it all coming down
      const near = Math.max(0.25, 1 - (sim.sweep?.gap ?? 40) / 45);
      sound.play('whoosh', { volume: 0.5 + near * 0.4, rate: 0.35 });
      sound.play('crumble', { volume: 0.35 + near * 0.6, rate: 0.55 });
      view.shake = Math.max(view.shake, 0.06 + near * 0.26);
      rumble(input.padDevice, 300, near * 0.6, near * 0.4);
      break;
    }
    case 'cut': {
      // Sliced through: off it slides (from where it was cut)
      storyMeshes.gone(ev.group);
      const w = sim.sweep;
      const at = w && !ev.group.startsWith('sq') ? wayAt(w.spec, w.s) : sim.player.pos;
      cutCity?.cut(ev.group, ev.boxes, at);
      shaking.delete(ev.group);
      const b = ev.boxes[0];
      if (b?.loose) {
        const mid = { x: (b.min.x + b.max.x) / 2, y: b.max.y, z: (b.min.z + b.max.z) / 2 };
        particles.burst(mid, ['#ff3048', '#c8b8a8', '#ffffff'], 16, 4, 0.09, 0.6, 8);
        sound.play('crumble', { volume: 0.6, rate: 1.2, at: mid, listener: ear });
      }
      break;
    }
    case 'edgeSlash':
      sound.play('whoosh', { volume: 0.8, rate: 0.8 + ev.combo * 0.12, at: ev.at, listener: ear });
      edgeMesh.slash(ev.combo);
      break;
    case 'edgeWave':
      particles.burst(ev.at, ['#ff5a6a', '#ffffff'], 12, 5, 0.06, 0.3, 0);
      sound.play('whoosh', { volume: 0.9, rate: ev.low ? 0.5 : 0.65, at: ev.at, listener: ear });
      break;
    case 'edgeLunge':
      sound.play('whoosh', { volume: 1, rate: 0.45, at: ev.at, listener: ear });
      particles.burst(ev.at, ['#ff5a6a', '#ffffff'], 10, 4, 0.06, 0.3, 4);
      edgeMesh.lunge();
      break;
    case 'edgeLeap':
      sound.play('whoosh', { volume: 0.7, rate: 0.4, at: ev.at, listener: ear });
      particles.burst(ev.at, ['#4a4e58', '#ff5a6a'], 14, 4, 0.08, 0.5, 6);
      break;
    case 'edgeSlam':
    case 'edgePhase': {
      const slam = ev.type === 'edgeSlam';
      particles.burst(ev.at, ['#ff5a6a', '#ffffff', '#4a4e58'], slam ? 30 : 20, 6, 0.1, 0.7, 8);
      sound.synth(slam ? 'bash' : 'erupt', { volume: 0.9, at: ev.at, listener: ear });
      const c = sim.player.pos;
      if (Math.hypot(c.x - ev.at.x, c.z - ev.at.z) < 12) view.shake = Math.max(view.shake, slam ? 0.4 : 0.3);
      rumble(input.padDevice, 220, 0.6, 0.5);
      break;
    }
    case 'edgeFeint':
      edgeMesh.feint();
      sound.play('whoosh', { volume: 0.4, rate: 1.6, at: ev.at, listener: ear });
      break;
    case 'edgeDash':
      sound.play('whoosh', { volume: 1, rate: 0.55, at: ev.at, listener: ear });
      particles.burst(ev.at, ['#4a4e58', '#ff5a6a', '#ffffff'], 12, 5, 0.07, 0.4, 4);
      edgeMesh.lunge();
      break;
    case 'edgeCounter':
      sound.synth('clang', { volume: 0.5, at: ev.at, listener: ear });
      sound.play('glitch', { volume: 0.4, rate: 1.8, at: ev.at, listener: ear });
      if (!said.has('edgeCounter')) {
        said.add('edgeCounter');
        dialogue.radio(MISSION2.counter, true);
      }
      break;
    case 'edgeRiposte':
      sound.synth('clang', { volume: 1, at: ev.at, listener: ear });
      sound.play('whoosh', { volume: 1, rate: 0.4, at: ev.at, listener: ear });
      particles.burst(ev.at, ['#ffffff', '#ff5a6a'], 16, 7, 0.06, 0.3, 0);
      edgeMesh.lunge();
      if (!said.has('edgeRiposte')) {
        said.add('edgeRiposte');
        dialogue.radio(MISSION2.riposte, true);
      }
      break;
    case 'edgeRead':
      sound.play('glitch', { volume: 0.5, rate: 2, at: ev.at, listener: ear });
      sayOnce('edgeRead', MISSION2.read);
      break;
    case 'edgeGrid':
      sound.play('chargeShot', { volume: 0.6, rate: 0.5, at: ev.at, listener: ear });
      sayOnce('edgeGrid', MISSION2.grid);
      break;
    case 'edgeGridCut':
      sound.play('whoosh', { volume: 1, rate: 0.7 });
      sound.synth('clang', { volume: 0.7 });
      view.shake = Math.max(view.shake, 0.18);
      rumble(input.padDevice, 120, 0.4, 0.5);
      break;
    case 'edgeBits':
      sound.play('whoosh', { volume: 0.8, rate: 1.3, at: ev.at, listener: ear });
      particles.burst({ ...ev.at, y: ev.at.y + 2 }, ['#ff5a6a', '#ffffff'], 16, 6, 0.06, 0.4, 0);
      sayOnce('edgeBits', MISSION2.bits);
      break;
    case 'bitFly':
      sound.play('whoosh', { volume: 0.6, rate: 1.7, at: ev.at, listener: ear });
      break;
    case 'bitBroke':
      particles.burst(ev.at, ['#ff5a6a', '#ffffff', '#ffd23f'], 22, 7, 0.07, 0.5, 6);
      sound.play('explode', { volume: 0.5, rate: 1.7, at: ev.at, listener: ear });
      break;
    case 'edgeSiphon':
      sound.synth('rumble', { volume: 0.6, at: ev.at, listener: ear });
      sayOnce('edgeSiphon', MISSION2.siphon);
      break;
    case 'edgeShorted': {
      // The whole city's current, through him: a flash, arcs off him to the ground all round, everything stops
      const chest = { ...ev.at, y: ev.at.y + 1.4 };
      const from = sim.boss?.edge?.pylons[ev.pylon]?.breaker ?? chest;
      for (let i = 0; i < 6; i++) arcs.strike(from, { x: chest.x + (Math.random() - 0.5), y: chest.y + (Math.random() - 0.5) * 1.6, z: chest.z + (Math.random() - 0.5) });
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * Math.PI * 2, d = 2 + Math.random() * 2.5;
        arcs.strike(chest, { x: chest.x + Math.cos(a) * d, y: ev.at.y + 0.05, z: chest.z + Math.sin(a) * d });
      }
      arcs.dome(chest, 3.4);
      particles.burst(chest, ['#5fe8ff', '#ffffff', '#ffd23f', '#ff5a6a'], 50, 9, 0.08, 0.9, 6);
      sound.play('zap', { volume: 1, rate: 0.6 });
      sound.synth('erupt', { volume: 0.8, at: ev.at, listener: ear });
      view.shake = Math.max(view.shake, 0.5);
      view.hitStop = Math.max(view.hitStop, BLADE_HIT_STOP * 2);
      rumble(input.padDevice, 420, 0.9, 0.8);
      if (sim.boss && sim.boss.mode !== 'dying') {
        hud.note('SHORTED!', '', 1.2, '#5fe8ff');
        if (!sayOnce('edgeShorted', MISSION2.shorted) && ev.breaker) sayOnce('edgeShorted2', MISSION2.shorted2);
      }
      break;
    }
    case 'edgeReboot':
      sound.play('ready', { volume: 0.6, rate: 0.6, at: ev.at, listener: ear });
      sound.play('whoosh', { volume: 0.6, rate: 0.7, at: ev.at, listener: ear });
      break;
    case 'edgeDown':
      // Off, like a light. Quiet
      sound.play('glitch', { volume: 1, rate: 0.4 });
      sound.music(null);
      particles.burst({ ...ev.at, y: ev.at.y + 1.6 }, ['#ff5a6a', '#ffffff'], 14, 3, 0.05, 0.6, 6);
      sayOnce('half', MISSION2.half);
      break;
    case 'edgeRoof':
      // The cinematic: the roof behind him slides off, and he doesn't look
      sound.play('whoosh', { volume: 0.9, rate: 0.4 });
      sound.play('crumble', { volume: 0.9, rate: 0.6 });
      view.shake = Math.max(view.shake, 0.25);
      break;
    case 'edgeSplit':
      // One cut, all the way round: the horizon goes
      sound.play('whoosh', { volume: 1, rate: 0.3 });
      sound.synth('clang', { volume: 1 });
      sound.play('crumble', { volume: 1, rate: 0.45 });
      sound.synth('rumble', { volume: 1 });
      sound.music(bossTheme());
      view.shake = Math.max(view.shake, 0.8);
      view.hitStop = Math.max(view.hitStop, BLADE_HIT_STOP * 2);
      rumble(input.padDevice, 900, 1, 0.8);
      sayOnce('edgeSplit', MISSION2.split);
      break;
    case 'breaker':
      particles.burst(ev.at, ['#ffc21a', '#ffffff'], 16, 5, 0.06, 0.4, 0);
      sound.play('door', { volume: 0.9, rate: 1.4, at: ev.at, listener: ear });
      sound.synth('horn', { volume: 0.25, at: ev.at, listener: ear });
      sayOnce('edgeArmed', MISSION2.armed);
      break;
    case 'breakerDead':
      particles.burst(ev.at, ['#8a7a88', '#ffffff'], 5, 3, 0.04, 0.2, 0);
      sound.play('punchBlock', { volume: 0.5, at: ev.at, listener: ear });
      break;
    case 'islandLive':
      sound.play('zap', { volume: 0.9, rate: 0.8, at: ev.at, listener: ear });
      arcs.dome({ ...ev.at, y: ev.at.y + 4.5 }, 2.2);
      view.shake = Math.max(view.shake, ev.onYou ? 0.4 : 0.15);
      if (ev.onYou) sayOnce('edgeOnYou', MISSION2.onYou);
      break;
    case 'pylonLive':
      sound.play('ready', { volume: 0.4, rate: 1.2, at: ev.at, listener: ear });
      particles.burst({ ...ev.at, y: ev.at.y + 4 }, ['#5fe8ff', '#ffffff'], 12, 3, 0.05, 0.5, 0);
      break;
    case 'edgeEvaded':
      particles.burst(ev.at, ['#ff5a6a', '#ffffff'], 10, 5, 0.05, 0.3, 0);
      sound.play('whoosh', { volume: 0.8, at: ev.at, listener: ear });
      if (!said.has('edgeEvaded')) {
        said.add('edgeEvaded');
        dialogue.radio(MISSION2.evaded, true);
      }
      break;
    case 'edgeBroke':
      // An Ultra Blast knocks his guard aside
      particles.burst(ev.at, ['#ffffff', '#ffd23f', '#ff5a6a'], 22, 8, 0.07, 0.4, 2);
      sound.synth('clang', { volume: 1, at: ev.at, listener: ear });
      edgeMesh.broke();
      view.shake = Math.max(view.shake, 0.2);
      break;
    case 'guarded':
      if (ev.shield) {
        // Off a warden's shield (or a watcher's shutter)
        if (sim.watching && sim.watching.watchers.some((k) => k.alive && Math.hypot(k.pos.x - ev.at.x, k.pos.z - ev.at.z) < 1)) sayOnce('watcher', MISSION4.watcher);
        particles.burst(ev.at, ['#ffffff', '#40e8ff'], 8, 7, 0.05, 0.2, 0);
        sound.synth('clang', { volume: 0.8, at: ev.at, listener: ear });
        break;
      }
      if (ev.dir && sim.boss) ricochets.spawn(ev.at, ev.dir, bossCentre(sim.boss), ev.power);
      particles.burst(ev.at, ['#ffffff', sim.boss?.ray ? '#ffcf3a' : '#ff5a6a'], 6, 7, 0.05, 0.18, 0);
      sound.play(sim.boss?.ray ? 'deflect' : 'punchBlock', { volume: 0.6, at: ev.at, listener: ear });
      if (sim.boss?.edge) {
        edgeMesh.parry();
        if (!said.has('edgeHint') && setEdgeParries(edgeParries + 1) >= 4) {
          said.add('edgeHint');
          dialogue.radio(MISSION2.hint);
        }
      }
      if (sim.boss?.ray && !said.has('lensHint')) {
        said.add('lensHint');
        dialogue.radio(MISSION4.hint);
      }
      break;
    case 'swing':
      arm.swing(ev.combo);
      // Its sweep of light, turned to match the cut: down from his right, down from his left, straight down
      slashArc.swing(slashFrom(), sim.player.yaw, ev.combo, slashTilt(), settings.thirdPerson ? 0.85 : 0.7, CUT_ROLL[Math.min(2, ev.combo)]);
      // A sharp whoosh over a heavy one, a jolt and a buzz: harder for the overhead
      sound.play('whoosh', { volume: 0.55, rate: 1.3 + ev.combo * 0.15 });
      sound.play('whoosh', { volume: 0.4, rate: 0.7 });
      view.shake = Math.max(view.shake, ev.combo >= 2 ? 0.07 : 0.035);
      rumble(input.padDevice, 50, 0.15, ev.combo >= 2 ? 0.45 : 0.3);
      break;
    case 'slashWave':
      // The overhead comes down and throws its wave: a crack, a hum, a kick
      sound.play('zap', { volume: 0.55, rate: 0.7 });
      sound.play('whoosh', { volume: 0.9, rate: 0.75 });
      particles.burst(ev.at, ['#ffffff', '#ff5a6a', '#ffd0d0'], 14, 5, 0.05, 0.3, 0);
      view.shake = Math.max(view.shake, 0.12);
      rumble(input.padDevice, 140, 0.5, 0.7);
      break;
    case 'slashWaveEnd':
      particles.burst(ev.at, ['#ffffff', '#ff5a6a', '#ff9aa4'], ev.wall ? 16 : 6, ev.wall ? 6 : 3, 0.05, 0.3, 0);
      if (ev.wall) sound.play('punch', { volume: 0.5, rate: 1.3 });
      break;
    case 'lunge':
      slashArc.swing(slashFrom(), sim.player.yaw, 2, slashTilt(), settings.thirdPerson ? 1 : 0.7);
      sound.play('whoosh', { volume: 0.8, rate: 0.9 });
      break;
    case 'swordDash':
      // Cutting through a slide or dash: the big cut, wide and flat, and a sharper whoosh. From a slide it's low,
      // just off the floor where the blade sweeps, left round to right
      arm.swing(2);
      if (sim.player.slide > 0 && settings.thirdPerson) {
        const p = sim.player.pos;
        slashArc.swing({ x: p.x, y: p.y + 0.42, z: p.z }, sim.player.yaw, 1, 0, 0.8, 0);
      } else slashArc.swing(slashFrom(), sim.player.yaw, 2, slashTilt(), settings.thirdPerson ? 1.25 : 0.9);
      sound.play('whoosh', { volume: 0.85, rate: 1.15 });
      sound.play('zap', { volume: 0.3, rate: 1.6 });
      // And its force: a ring of the blade's red bursting out flat round him at the height it cuts, a spray of
      // red sparks flung out round him, a heavy whoosh and a punch under it, the view jolted, the speed lines
      // kicked, a hard rumble
      {
        const p = sim.player.pos;
        const low = sim.player.slide > 0;
        const at = { x: p.x, y: p.y + (low ? 0.42 : 1.0), z: p.z };
        airBursts.start(at, SWORD_DASH_BURST);
        for (let i = 0; i < 16; i++) {
          const a = (i / 16) * Math.PI * 2 + Math.random() * 0.3;
          const s = 5 + Math.random() * 3;
          particles.spray(at, { x: Math.sin(a) * s, y: 0.5 + Math.random() * 1.5, z: Math.cos(a) * s }, Math.random() < 0.6 ? '#ff5a6a' : '#ffffff', 0.05, 0.3, 6);
        }
        sound.play('whoosh', { volume: 0.55, rate: 0.6 });
        sound.play('punch', { volume: 0.4, rate: 0.7 });
        view.shake = Math.max(view.shake, 0.09);
        speedLines.burst(0.8);
        rumble(input.padDevice, 160, 0.55, 0.7);
      }
      break;
    case 'bladeReady':
      arm.bladeReady();
      sound.play('select', { volume: 0.25, rate: 0.8 });
      break;
    case 'bladeHit':
      // The blade bites: everything stops for an instant, a spray of sparks, a crack over the punch, a jolt
      particles.burst(ev.at, ['#ffffff', '#ff5a6a', '#ffd0d0'], 18, 8, 0.07, 0.3, 2);
      sound.play('punch', { volume: 0.8 });
      sound.play('zap', { volume: 0.3, rate: 1.8 });
      view.hitStop = Math.max(view.hitStop, BLADE_HIT_STOP);
      view.shake = Math.max(view.shake, 0.07);
      rumble(input.padDevice, 60, 0.35, 0.5);
      break;
    case 'parried':
      particles.burst(ev.at, ['#ffffff', '#ff5a6a', '#fff27a'], 16, 8, 0.05, 0.3, 0);
      sound.play('deflect', { volume: 0.8, rate: 1.4 });
      sound.play('zap', { volume: 0.35, rate: 2.2 });
      view.hitStop = Math.max(view.hitStop, BLADE_HIT_STOP * 1.5);
      view.shake = Math.max(view.shake, 0.08);
      rumble(input.padDevice, 80, 0.5, 0.7);
      hud.note('PARRY!', ev.back ? 'RETURN TO SENDER' : '', 0.7, '#ff5a6a');
      break;
    case 'vertexLand': {
      const p = sim.player.pos;
      const d = Math.hypot(p.x - ev.at.x, p.z - ev.at.z);
      if (d < 10) view.shake = Math.max(view.shake, 0.18 * (1 - d / 10));
      particles.burst(ev.at, ['#c9d2dc', '#9aa3ad'], 8, 3, 0.06, 0.3, 0); // (a puff of dust, no more: it isn't the shockwave)
      sound.play('land', { volume: 0.8, rate: 0.7, at: ev.at, listener: ear });
      break;
    }
    case 'vertexWave':
      view.shake = Math.max(view.shake, 0.3);
      rumble(input.padDevice, 200, 0.6, 0.6);
      particles.burst(ev.at, ['#ff5a1f', '#ffb03a', '#fff2c8'], 24, 9, 0.1, 0.5, 2);
      sound.play('explode', { volume: 0.6, rate: 1.3 });
      sound.synth('erupt', { volume: 0.35, at: ev.at, listener: ear });
      break;
    case 'vertexOpen':
      // Its shell opens: the plates lift off, the core blazes
      particles.burst(ev.at, ['#f8ffd0', '#c8f040', '#ffffff'], 14, 4, 0.06, 0.4, 0);
      sound.play('select', { volume: 0.6, rate: 0.6, at: ev.at, listener: ear });
      if (chapter === 'mission1' && !said.has('vertexOpen')) {
        said.add('vertexOpen');
        dialogue.radio(MISSION1.open, true);
      }
      break;
    case 'vertexAim':
      sound.play('zap', { volume: 0.5, rate: 0.6, at: ev.at, listener: ear, facing: sim.player.yaw });
      if (chapter === 'mission1' && !said.has('vertexAim')) {
        said.add('vertexAim');
        dialogue.radio(MISSION1.aim, true);
      }
      break;
    case 'vertexLaunch':
      sound.play('jump', { volume: 0.9, rate: 0.5, at: ev.at, listener: ear });
      particles.burst(ev.at, ['#c8f040', '#9aa3ad'], 10, 5, 0.06, 0.3, 0);
      break;
    case 'vertexRebound': {
      const p = sim.player.pos;
      const d = Math.hypot(p.x - ev.at.x, p.z - ev.at.z);
      view.shake = Math.max(view.shake, 0.25 * Math.max(0, 1 - d / 16));
      particles.burst(ev.at, ['#c8f040', '#ffffff', '#8a5a40'], 16, 6, 0.08, 0.4, 0);
      sound.play('land', { volume: 1, rate: 0.55, at: ev.at, listener: ear });
      break;
    }
    case 'vertexKnocked':
      view.shake = Math.max(view.shake, 0.3);
      particles.burst(ev.at, ['#ffffff', '#c8f040'], 24, 7, 0.08, 0.4, 0);
      sound.play('explode', { volume: 0.5, rate: 1.6, at: ev.at, listener: ear });
      if (chapter === 'mission1' && !said.has('vertexKnocked')) {
        said.add('vertexKnocked');
        dialogue.radio(MISSION1.knocked, true);
      }
      break;
    case 'vertexFlare':
      if (chapter === 'mission1' && !said.has('vertexFlare')) {
        said.add('vertexFlare');
        dialogue.radio(MISSION1.flare, true);
      }
      break;
    case 'vertexPinball':
      // Two thirds: round all four walls
      view.shake = Math.max(view.shake, 0.35);
      rumble(input.padDevice, 300, 0.8, 0.8);
      particles.burst(ev.at, ['#ff3b2a', '#c8f040', '#ffffff'], 30, 8, 0.1, 0.6, 0);
      sound.play('explode', { volume: 0.5, rate: 0.8 });
      if (chapter === 'mission1') dialogue.radio(MISSION1.pinball);
      break;
    case 'vertexCamp':
      sound.play('zap', { volume: 0.4, rate: 1.4, at: ev.at, listener: ear });
      if (chapter === 'mission1' && !said.has('vertexCamp')) {
        said.add('vertexCamp');
        dialogue.radio(MISSION1.camp, true);
      }
      break;
    default: return false;
  }
  return true;
}
