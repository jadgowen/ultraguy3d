// The Sketchbook's fights: what EX draws, heard; and everything the story would do with a win, kept from doing it.
import { CLEAR_TIME, DEATH_TIME, type SimEvent } from '../../game/sim';
import { rumble } from '../../gamepad';
import { hud, input, particles, sound, view } from '../stage';
import { bossTheme, bout, chapter, enemyMeshes, said, sim } from '../load';
import { againBout, boutName, colourOf, finishBout, introName, machineDown } from '../bout';
import type { Heard } from './heard';

export function boutCues(ev: SimEvent, { ear }: Heard): boolean {
  if (!bout) return false;
  const colour = bout.who ? colourOf(bout.who) : '#ffd23f';
  switch (ev.type) {
    // --- EX ---
    case 'exCall':
      // (what to do about it, the first time; after that, only its name)
      if (!said.has(`ex-${ev.name}`)) {
        said.add(`ex-${ev.name}`);
        hud.note(ev.name, ev.how, 2.6, colour);
      } else hud.note(ev.name, '', 1.1, colour);
      sound.play('glitch', { volume: 0.4, rate: 1.5 });
      return true;
    case 'ex': {
      const o = { at: ev.at, listener: ear };
      if (ev.what === 'drawn') sound.play('select', { volume: 0.4, rate: 0.7 + Math.random() * 0.1, ...o });
      else if (ev.what === 'struck') {
        sound.play('zap', { volume: 0.5, rate: 0.7 + Math.random() * 0.2, ...o });
        particles.burst({ x: ev.at.x, y: ev.at.y + 0.4, z: ev.at.z }, [colour, '#ffffff'], 8, 5, 0.08, 0.4, 5);
      } else {
        sound.synth('pop', { volume: 0.8, ...o });
        particles.burst(ev.at, [colour, '#ffffff', '#14141a'], 18, 5, 0.08, 0.5, 4);
      }
      return true;
    }
    // --- SURVIVAL ---
    case 'spared':
      hud.say('STUCK BACK TOGETHER', 2);
      sound.play('glitch', { volume: 0.9, rate: 0.6 });
      sound.play('checkpoint', { volume: 0.8, rate: 0.8 });
      particles.burst(ev.at, ['#fff4c0', '#ffffff'], 40, 6, 0.12, 0.9, 2);
      view.shake = Math.max(view.shake, 0.4);
      return true;
    case 'enemyKilled': machineDown(); return false;
    case 'hurt': bout.hits++; return false;
    case 'died':
      rumble(input.padDevice, 450, 1, 1);
      hud.say(bout.run ? `DOWN, ON ROUND ${bout.run.round}` : bout.rush ? `DOWN, WITH ${bout.rush.list.length - bout.rush.at} TO GO` : 'DOWN!', DEATH_TIME);
      particles.burst(ev.at, ['#ffc070', '#f28c28', '#ffffff'], 40, 6, 0.15, 1.4, 0);
      sound.music(null);
      sound.play('die');
      return true;
    case 'respawned':
      if (bout.run) {
        bout.run.phase = 'over';
        enemyMeshes.build(sim.enemies);
        finishBout();
      } else if (bout.rush) finishBout(true);
      else againBout();
      return true;
    // --- Won: said, and that's all (nothing's yours that wasn't; nowhere's further on) ---
    case 'stageClear':
      hud.say(`${boutName(bout).replace(/^(SURVIVAL|BOSS RUSH).*/, introName())}: BEATEN`, CLEAR_TIME);
      sound.music('victory');
      if (bout.run) { bout.run.hp = sim.hp; bout.run.shell = sim.shell; }
      return true;
    case 'stageDone': finishBout(); return true;
    case 'bossIntro':
      hud.say(introName(), 2.2);
      sound.music(chapter === 'mission9' ? 'finalboss' : bossTheme());
      return true;
    case 'toolGot': case 'trigger': case 'note': case 'checkpoint': case 'interact': case 'cleared': case 'doorLocked': return true;
    default: return false;
  }
}
