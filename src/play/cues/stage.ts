// The stage: its doors and its checkpoints, falling and coming back, what you pick up, and its boss turning up and going down.
import { CLEAR_TIME, DEATH_TIME, type SimEvent, VICTORY_TIME } from '../../game/sim';
import { WALL_GROUP } from '../../game/cullArena';
import { chipWall } from '../../render/walls';
import {
  DEPTHWORKS, MISSION1, MISSION2, MISSION3, MISSION4, MISSION5, MISSION6, MISSION7, MISSION8, MISSION9, WALKER, VANTAGE, RAILYARD, NOTES,
  PROLOGUE,
} from '../../story/script';
import { TOOLS, HELD_TOOLS } from '../../game/tools';
import { FINALE } from '../../game/finale';
import { storeSave } from '../../save';
import { rumble } from '../../gamepad';
import { dialogue, hero, hud, input, particles, save, sound, view } from '../stage';
import {
  bossTheme, chapter, cutCity, enemyMeshes, loadChapter, miniMeshes, rampage, replaying, said, scenery, shaking, sim, springTown, stage,
  storyMeshes,
} from '../load';
import { ending, play, setArriving, setBeamHome, toTitle } from '../flow';
import { toolHow } from '../bench';
import { interact, storyTrigger } from '../story';
import type { Heard } from './heard';

/** SCALE's town: a rampage, things brought down one on the heels of the last (how many; time left to keep it going). */
const RAMPAGE_WINDOW = 2.2;

/** Getting through it. */
export function stageCues(ev: SimEvent, { gotWeapon, ear }: Heard): boolean {
  switch (ev.type) {
    case 'died':
      rumble(input.padDevice, 450, 1, 1);
      hud.say('DOWN!', DEATH_TIME);
      particles.burst(ev.at, ['#ffc070', '#f28c28', '#ffffff'], 40, 6, 0.15, 1.4, 0); // him, in pieces
      sound.music(null);
      sound.play('die');
      break;
    case 'respawned':
      enemyMeshes.build(sim.enemies);
      hud.say('READY', 1.2);
      if (chapter !== 'prologue' || !sim.culled.size) sound.music(stage.music); // the Prologue's music went with the street
      sound.play('ready', { volume: 0.6 });
      // Mission 2: caught by the sweep (or anything else on the way): the clock's started again
      if (chapter === 'mission2' && sim.sweep?.on && !sim.sweep.held && !said.has('sweepLost')) {
        said.add('sweepLost');
        dialogue.radio(MISSION2.lost, true);
      }
      break;
    case 'pickup': {
      const colors = ev.kind === 'weapon' ? ['#3aa0ff', '#ffffff'] : ev.big ? ['#ffd23f', '#ffffff'] : ['#ff3b3b', '#ffffff'];
      particles.burst(ev.at, colors, 10, 3, 0.05, 0.4, -2);
      sound.play('pickup', { volume: 0.6 });
      break;
    }
    case 'checkpoint':
      hud.say('CHECKPOINT', 1.2);
      sound.play('checkpoint', { volume: 0.6 });
      break;
    case 'cleared': if (!chapter) hud.say('ALL ENEMIES DOWN!', 3); break;
    case 'doorLocked': hud.say('SEALED IN', 1.5); break;
    case 'stageClear':
      if (chapter === 'depthworks') {
        // Nothing to take from DEPTH but the focus: the Ultra Gun works again (Rivet fits it at home)
        if (!save.done.includes('depthworks')) save.done.push('depthworks');
        save.chapter = 'hub';
        storeSave(save);
        dialogue.radio(DEPTHWORKS.won);
      }
      if (chapter === 'mission5') {
        // Nothing to take from FOG: Pip back is the prize
        if (!save.done.includes('mission5')) save.done.push('mission5');
        save.chapter = 'hub';
        storeSave(save);
        dialogue.radio(MISSION5.won);
      }
      if (chapter === 'mission8') {
        // Nothing to take from MESH: the mission's done, and the way to CULL is open
        if (!save.done.includes('mission8')) save.done.push('mission8');
        save.chapter = 'hub';
        storeSave(save);
        dialogue.radio(MISSION8.won);
      }
      if (chapter === 'railyard') {
        // Nothing to take from SPLINE but a curl of it for the wall
        if (!save.done.includes('railyard')) save.done.push('railyard');
        save.chapter = 'hub';
        storeSave(save);
        dialogue.radio(RAILYARD.won);
      }
      if (chapter === 'vantage') {
        // Nothing to take from VANTAGE: the world's in one piece again, from everywhere
        if (!save.done.includes('vantage')) save.done.push('vantage');
        save.chapter = 'hub';
        storeSave(save);
        dialogue.radio(VANTAGE.won);
      }
      if (chapter === 'walker') {
        // Nothing to take from SCALE but a handle for the wall, and the town its own size again
        if (!save.done.includes('walker')) save.done.push('walker');
        save.chapter = 'hub';
        storeSave(save);
        dialogue.radio(WALKER.won);
      }
      if (chapter === 'mission9') {
        // The end: nothing to take from CULL. It's seen, and that's all it needed
        if (!save.done.includes('mission9')) save.done.push('mission9');
        save.chapter = 'hub';
        storeSave(save);
      }
      if (!gotWeapon) hud.say('MISSION COMPLETE!', CLEAR_TIME);
      if (sim.level.goal) particles.burst(sim.level.goal, ['#ffd23f', '#ffffff', '#fff3b0'], 60, 8, 0.12, 2, 2);
      sound.music('victory');
      break;
    case 'restarted': hud.say(sim.level.name, 2.2); break;
    case 'doorOpening':
    case 'doorClosing':
      sound.play('door', { volume: 0.7 });
      break;
    case 'bossIntro':
      hud.say(ev.name, 2.2);
      // CULL, the first time: its cinematic (its own music, timed to it); after that, the fight
      // VERTEX, the first time: quiet till it lands
      // FACE, the first time: quiet till its shell seals
      // FOG, the first time: quiet till it sinks back under
      // MESH, the first time: quiet till it's up out of the floor
      sound.music(chapter === 'mission9' ? (sim.cinema ? 'cullrise' : 'finalboss') : (chapter === 'mission1' || chapter === 'mission2' || chapter === 'mission3' || chapter === 'mission4' || chapter === 'mission5' || chapter === 'mission6' || chapter === 'mission7' || chapter === 'depthworks' || chapter === 'mission8' || chapter === 'walker' || chapter === 'vantage' || chapter === 'railyard') && sim.cinema ? null : bossTheme());
      if (chapter === 'railyard' && !sim.cinema) dialogue.radio(RAILYARD.retry, true);
      if (chapter === 'vantage' && !sim.cinema) dialogue.radio(VANTAGE.retry, true);
      if (chapter === 'walker' && !sim.cinema) dialogue.radio(WALKER.retry, true);
      if (chapter === 'depthworks' && !sim.cinema) dialogue.radio(DEPTHWORKS.retry, true);
      if (chapter === 'mission1' && !sim.cinema) dialogue.radio(MISSION1.again, true);
      if (chapter === 'mission2' && !sim.cinema) dialogue.radio(MISSION2.retry, true);
      if (chapter === 'mission3' && !sim.cinema) dialogue.radio(MISSION3.retry, true);
      if (chapter === 'mission4' && !sim.cinema) dialogue.radio(MISSION4.retry, true);
      if (chapter === 'mission5' && !sim.cinema) dialogue.radio(MISSION5.retry, true);
      if (chapter === 'mission6' && !sim.cinema) dialogue.radio(MISSION6.retry, true);
      if (chapter === 'mission7' && !sim.cinema) dialogue.radio(MISSION7.retry, true);
      if (chapter === 'mission8' && !sim.cinema) dialogue.radio(MISSION8.retry, true);
      if (chapter === 'mission9' && !sim.cinema) dialogue.radio(MISSION9.again, true);
      break;
    case 'bossDefeated':
      storeSave(save);
      if (ev.boss === 'cull') {
        // CULL doesn't explode. It's seen, all of it, and it's still there
        particles.burst(ev.at, ['#ffffff', '#ffd8a0', '#f4f4ff'], 40, 3, 0.1, 2.5, -1);
        sound.music(null);
        sound.play('checkpoint', { volume: 0.6, rate: 0.6 });
        dialogue.radio(MISSION9.won, true);
        break;
      }
      if (ev.boss in FINALE && ev.boss !== 'depth') break; // (its end's a film: finaleCue)
      if (ev.boss !== 'depth') hud.say(`${ev.name} DEFEATED`, 2.4);
      if (ev.boss === 'depth') {
        // DEPTH comes apart by itself (depthBurst, depthShed, depthDown): first it shudders, its eye going out
        sound.music(null);
        sound.play('glitch', { volume: 0.8, rate: 0.6 });
        sound.synth('clang', { volume: 0.5 });
        view.shake = 0.4;
        break;
      }
      // Rings of energy bursting outward, like the 2D game's boss explosions
      for (let i = 0; i < 4; i++) particles.burst(ev.at, ['#ffffff', '#f8e040', '#3a4fa0', '#9fd8ff'], 24, 4 + i * 3, 0.14, 2.2, 0);
      view.shake = 0.6;
      sound.music(null);
      sound.play('explode');
      break;
    case 'switchHit':
      particles.burst(ev.at, ['#ffe060', '#ffffff', '#b080ff'], 16, 5, 0.07, 0.4, 0);
      sound.play('checkpoint', { volume: 0.6, rate: 0.8, at: ev.at, listener: ear });
      break;
    case 'stageDone':
      if (chapter === 'mission9') {
        ending();
        break;
      }
      if (chapter === 'mission1' || chapter === 'mission2' || chapter === 'mission3' || chapter === 'mission4' || chapter === 'mission5' || chapter === 'mission6' || chapter === 'mission7' || chapter === 'depthworks' || chapter === 'mission8' || chapter === 'walker' || chapter === 'vantage' || chapter === 'railyard') {
        setArriving(replaying ? null : chapter);
        setBeamHome(true); // (he beamed out: he beams in)
        loadChapter('hub');
        play();
      } else toTitle();
      break;
    case 'toolGot': {
      const t = TOOLS[ev.id];
      // Yours, but Rivet fits it back home (a mission played again has nothing new)
      if (!save.tools.includes(ev.id)) {
        save.tools.push(ev.id);
        if (chapter) save.fitting.push(ev.id);
      }
      if (chapter && !save.done.includes(chapter)) save.done.push(chapter);
      save.chapter = 'hub';
      storeSave(save);
      if (!chapter) hero.forge(ev.id);
      hud.say(HELD_TOOLS.includes(ev.id) ? `${t.name}: YOURS TO KEEP` : `YOU GOT ${t.name}`, VICTORY_TIME);
      hud.note(t.blurb.toUpperCase(), chapter && !HELD_TOOLS.includes(ev.id) ? 'take it home: Rivet will fit it' : toolHow(ev.id), VICTORY_TIME, t.colour);
      dialogue.radio(chapter === 'mission7' ? MISSION7.won : chapter === 'mission6' ? MISSION6.won : chapter === 'mission5' ? MISSION5.won : chapter === 'mission4' ? MISSION4.won : chapter === 'mission3' ? MISSION3.won : chapter === 'mission2' ? MISSION2.won : MISSION1.won);
      if (ev.id === 'aegisShell') hud.setShell(sim.shell);
      break;
    }
    case 'broken': {
      storyMeshes.gone(ev.group);
      cutCity?.show(ev.group, false);
      miniMeshes?.collapse(ev.group, ev.fall);
      if (chapter === 'walker') {
        // A rampage: everything brought down close on the heels of the last
        rampage.n++;
        rampage.t = RAMPAGE_WINDOW;
      }
      if (ev.group === 'glass') {
        // The skylight, all of it, and the floor out from under you
        springTown?.shatter(ev.at);
        for (let k = 0; k < 5; k++) sound.play('crumble', { volume: 0.8, rate: 1.3 + k * 0.15 });
        sound.play('whoosh', { volume: 0.8, rate: 0.5 });
        view.shake = Math.max(view.shake, 0.6);
        view.hitStop = Math.max(view.hitStop, 0.07);
        view.dashKick = Math.max(view.dashKick, 14);
        dialogue.radio(MISSION1.glass, true);
      }
      const b = ev.boxes[0];
      const mid = b ? { x: (b.min.x + b.max.x) / 2, y: (b.min.y + b.max.y) / 2, z: (b.min.z + b.max.z) / 2 } : ev.at;
      for (const box of ev.boxes) {
        // (SCALE's town: dust and brick, more for a bigger building)
        if (chapter === 'walker') particles.burst({ x: (box.min.x + box.max.x) / 2, y: box.max.y * 0.6, z: (box.min.z + box.max.z) / 2 }, ['#d8c8b0', '#b84a3a', '#f4ead8', '#8a8e96'], Math.min(40, 8 + Math.round((box.max.y - box.min.y) * 6)), 4 + (box.max.y - box.min.y), 0.08, 0.7, 6);
        else particles.burst({ x: (box.min.x + box.max.x) / 2, y: box.max.y * 0.6, z: (box.min.z + box.max.z) / 2 }, ['#f2b233', '#1a1a1a', '#ffffff', '#9aa3ad'], 30, 8, 0.14, 1, 0);
      }
      view.shake = Math.max(view.shake, 0.3);
      sound.play('explode', { volume: 0.8, at: mid, listener: ear });
      sound.play('crumble', { volume: 0.7, at: mid, listener: ear });
      break;
    }
    case 'chipped':
      chipWall(ev.at);
      particles.burst(ev.at, ['#f2b233', '#1a1a1a', '#ffffff'], 6, 4, 0.06, 0.3, 6);
      sound.play('punchBlock', { volume: 0.35, at: ev.at, listener: ear });
      break;
    case 'restored':
      miniMeshes?.restore(ev.group);
      cutCity?.show(ev.group, true);
      storyMeshes.restore(ev.group);
      scenery?.restored(ev.group);
      storyMeshes.jiggle(ev.group, 0);
      shaking.delete(ev.group);
      break;
    case 'trigger': storyTrigger(ev.id); break;
    case 'interact': interact(ev.id); break;
    case 'note': {
      const n = NOTES[ev.id];
      if (!save.notes.includes(ev.id)) save.notes.push(ev.id);
      storeSave(save);
      particles.burst(sim.player.pos, ['#ffd23f', '#ffffff'], 16, 3, 0.05, 0.6, -2);
      sound.play('pickup', { volume: 0.7 });
      // Read it: the action waits until you put it down
      if (n) dialogue.read(n.title, n.text, 'THE CREATOR LEFT THIS · READ IT AGAIN ON THE NOTES BOARD');
      else hud.note('DEV NOTE', 'the Creator left this · read it again on the notes board', 4);
      break;
    }
    case 'culled':
      storyMeshes.culled(ev.group, ev.boxes);
      scenery?.culled(ev.group);
      if (ev.group.startsWith(WALL_GROUP)) {
        // CULL's hall: a panel of wall goes, in a burst of the cubes it was made of
        for (const b of ev.boxes) {
          for (let k = 0; k < 4; k++) {
            const at = { x: b.min.x + (b.max.x - b.min.x) * Math.random(), y: b.min.y + (b.max.y - b.min.y) * (k + Math.random()) / 4, z: b.min.z + (b.max.z - b.min.z) * Math.random() };
            particles.burst(at, ['#ffffff', '#5c5c68', '#06060a', '#d8dcff'], 6, 7, 0.18, 1.1, -4);
          }
          const mid = { x: (b.min.x + b.max.x) / 2, y: b.min.y + 3, z: (b.min.z + b.max.z) / 2 };
          sound.play('glitch', { volume: 0.55, rate: 0.5 + Math.random() * 0.3, at: mid, listener: ear });
          sound.play('crumble', { volume: 0.45, rate: 0.7, at: mid, listener: ear });
        }
        view.shake = Math.max(view.shake, 0.12);
      }
      if (shaking.delete(ev.group)) {
        // An island tile falls away into nothing
        const b = ev.boxes[0];
        const at = b ? { x: (b.min.x + b.max.x) / 2, y: b.max.y, z: (b.min.z + b.max.z) / 2 } : sim.player.pos;
        particles.burst(at, ['#4a5068', '#40ffd0', '#1c1430', '#ffffff'], 26, 5, 0.12, 0.9, -6);
        sound.play('crumble', { volume: 0.8, at, listener: ear });
      }
      if (chapter === 'prologue' && !said.has('culled')) {
        said.add('culled');
        sound.music(null); // the music goes with it
        sound.play('zap', { volume: 0.4, rate: 0.5 });
        dialogue.radio([...PROLOGUE.cull, ...PROLOGUE.culled]);
      }
      break;
    default: return false;
  }
  return true;
}
