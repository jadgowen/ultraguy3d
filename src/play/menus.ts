// The menus (src/menus.ts), told what each of their buttons does; and the pad and the arrows moving about in them.
import { CHAPTERS, type Chapter } from '../levels';
import { SKINS, type SkinId, skinState } from '../game/skins';
import { Menus } from '../menu';
import { UPGRADES, canBuy, canLevel, levelPrice } from '../game/upgrades';
import { PAD_BUTTONS } from '../keys';
import { SLOTS, currentSlot, emptySave, loadSave, storeSave } from '../save';
import { storeSettings } from '../settings';
import { comfort, dialogue, input, save, settings, sound } from './stage';
import type { Fighter } from '../levels/bouts';
import { bout, chapter, sim } from './load';
import { goTo } from './loading';
import { openPhoto } from './photo';
import { againBout, closeBook, leaveBout, startBossRush, startRematch, startSurvival } from './bout';
import { continueGame, mode, newGame, play, toTitle } from './flow';
import { dress } from './bench';

export const menus = new Menus(document.getElementById('menu')!, settings, {
  start: newGame,
  continueGame,
  files: () => SLOTS.map((slot) => {
    const s = slot === currentSlot() ? save : loadSave(slot);
    return { slot, where: s.chapter ? CHAPTERS[s.chapter].level.name : null, done: s.done.length, difficulty: s.difficulty, current: slot === currentSlot() };
  }),
  difficulty: () => save.difficulty,
  setDifficulty: (d) => {
    save.difficulty = d;
    storeSave(save);
  },
  buy: (id) => {
    if (canBuy(id, save.bolts, save.upgrades, save.tools) !== 'ok') return;
    save.bolts -= UPGRADES[id].price;
    save.upgrades.push(id);
    storeSave(save);
    sim.fit(id); // at once: try it on the beach
    sound.play('checkpoint', { volume: 0.7 });
    menus.showBench(save.bolts, save.upgrades, save.levels, save.tools, suits(), id);
  },
  level: (id) => {
    if (canLevel(id, save.levels[id], save.bolts, save.tools) !== 'ok') return;
    save.bolts -= levelPrice(save.levels[id]);
    save.levels[id]++;
    storeSave(save);
    sim.levelUp(id); // (its own count: it was given a copy)
    sound.play('checkpoint', { volume: 0.7 });
    sound.play('ready', { volume: 0.5, rate: 0.8 + save.levels[id] * 0.12 }); // (higher, the higher you've gone)
    menus.showBench(save.bolts, save.upgrades, save.levels, save.tools, suits(), id);
  },
  suit: (id) => {
    const state = skinState(id, save.bolts, save.skins, save.skin);
    if (state === 'wearing' || state === 'short' || state === 'locked') return;
    if (state === 'ok') {
      save.bolts -= SKINS[id].price;
      save.skins.push(id);
      sound.play('checkpoint', { volume: 0.7 });
    } else sound.synth('pop');
    save.skin = id;
    storeSave(save);
    dress(sim.arsenal.equipped); // on at once: he's standing right there
    menus.showBench(save.bolts, save.upgrades, save.levels, save.tools, suits(), id);
  },
  pickMission: (id) => {
    dialogue.clear();
    goTo(id as Chapter);
  },
  resume: play,
  restart: () => {
    if (bout) return againBout();
    if (chapter) goTo(chapter);
    else play();
  },
  quit: toTitle,
  photo: () => openPhoto(),
  rush: () => startBossRush(),
  survival: startSurvival,
  bout: (who, ex) => startRematch(who as Fighter, ex),
  again: againBout,
  closeBook,
  leave: leaveBout,
  sound: (kind) => (kind === 'move' ? sound.play('select', { volume: 0.16, rate: 1.7 }) : sound.play('select', { volume: 0.4, rate: 1.15 })),
  settingsChanged: (s) => {
    storeSettings(s);
    sound.setVolumes(s.music, s.sfx);
    comfort();
  },
  capture: (on) => {
    input.capturing = on;
  },
  eraseSave: () => {
    Object.assign(save, emptySave(), { difficulty: save.difficulty, rangeBest: save.rangeBest, seekBest: save.seekBest, ballBest: save.ballBest, records: save.records, cards: save.cards, skins: save.skins, skin: save.skin });
    storeSave(save);
    menus.setContinue(false);
    sim.equip('buster');
    sim.arsenal.owned = ['buster'];
  },
});

/**
 * His colours: with the Ultra Gun in hand, the suit he's wearing (src/game/skins.ts); another weapon paints
 * him its own, the classic way.
 */
export function suits(): { owned: SkinId[]; wearing: SkinId } {
  return { owned: save.skins, wearing: save.skin };
}

/** Not playing: the menus, by pad (and anything typed is dropped). */
export function menuInput(dt: number): void {
  input.read(dt); // drop anything typed while paused
  // Pads in the menus: D-pad or stick to move, A to choose, B to go back, Start to start or resume
  const pp = input.padFrame?.pressed;
  menus.setPadKind(input.padKind);
  if (pp?.size && menus.listeningPad) {
    // CONTROLS is waiting for a pad button: this press is it
    const b = PAD_BUTTONS.find((x) => pp.has(x));
    if (b) menus.padButton(b);
  } else if (pp?.size) {
    if (pp.has('menuUp')) menus.navigate('up');
    if (pp.has('menuDown')) menus.navigate('down');
    if (pp.has('menuLeft')) menus.navigate('left');
    if (pp.has('menuRight')) menus.navigate('right');
    if (mode === 'crawl') {
      if (pp.has('A') || pp.has('START')) dialogue.advance();
    } else if (pp.has('A')) menus.activate();
    if (pp.has('B')) menus.back();
    if (pp.has('START')) {
      if (mode === 'paused' || mode === 'missions' || mode === 'bench') play();
      else if (mode === 'sketchbook') closeBook();
      else if (mode === 'cards') menus.back();
      else if (mode === 'title') menus.activate();
    }
  }
}
