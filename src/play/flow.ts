// Where you are in it: playing, paused, on the title; a new game, going on with one, the ends of acts, and home again.
import { CHAPTERS, type Chapter } from '../levels';
import { missionNumber } from '../story/order';
import { beamsIn } from '../game/beamin';
import {
  ACT2_CRAWL, ACT3_CRAWL, ACT4_CRAWL, CRAWL, HAULER, HINTS, HOMECOMING, HUB, type Line, DEPTHWORKS, MISSION1, MISSION2, MISSION3, MISSION4,
  MISSION5, MISSION6, MISSION7, MISSION8, MISSION9, SORTIE, WALKER, VANTAGE, RAILYARD, PROLOGUE,
} from '../story/script';
import { RAMP_GROUP, WORKSHOP_GROUP } from '../levels/homecoming';
import { keysFor } from '../keys';
import { type Slot, currentSlot, emptySave, loadSave, pickSlot, storeSave } from '../save';
import { type Difficulty } from '../game/difficulty';
import { dialogue, feel, hud, input, save, settings, sound, titleScene } from './stage';
import { book, bookOpen, boutBegins, boutName } from './bout';
import { flight } from './fly';
import { goTo } from './loading';
import { bossTheme, bout, chapter, replaying, setBeamT, setStarted, sim, stage, started } from './load';
import { menus, suits } from './menus';
import { dress, startRepair, useKey } from './bench';

/** Coming home from a mission: he beams in there too. */
let beamHome = false;

/** What's said once he's done (welcome-home lines that waited for him). */
export let afterFit: Line[] = [];

/** It said "not yet" to you walking aboard early. */
export let toldNotYet = false;

/** Just came through the workshop door (Rivet and Pip say hello). */
let arriving: Chapter | null = null;

// --- Title, playing, paused ---
type Mode = 'title' | 'playing' | 'paused' | 'crawl' | 'missions' | 'bench' | 'sketchbook' | 'cards' | 'loading' | 'photo';

export let mode: Mode = 'title';
export let playing = false;

/** In a stage (the action slots show): playing, or paused over it. */
export const inStageNow = () => mode === 'playing' || mode === 'paused' || mode === 'missions' || mode === 'bench' || mode === 'sketchbook' || mode === 'photo';

export function setMode(m: Mode): void {
  if (m === 'title') titleScene.begin(save.skin);
  mode = m;
  playing = m === 'playing';
  input.active = playing;
  document.body.classList.toggle('on-title', m === 'title' || m === 'crawl');
  document.body.classList.toggle('paused', m === 'paused' || m === 'missions' || m === 'bench' || m === 'sketchbook');
  document.body.classList.toggle('at-cards', m === 'cards');
  menus.setBout(!!bout);
  if (m === 'missions') menus.showMissions();
  else if (m === 'sketchbook') menus.showBook(book());
  else if (m === 'cards') menus.show(null); // (its pages come and go: src/play/cards.ts)
  else if (m === 'bench') menus.showBench(save.bolts, save.upgrades, save.levels, save.tools, suits());
  else menus.show(m === 'title' ? 'title' : m === 'paused' ? 'pause' : null);
  if (m === 'title') menus.setContinue(save.chapter !== null, save.chapter ? CHAPTERS[save.chapter].level.name : '');
  if (m === 'paused') menus.setPhoto(!flight && !(sim.unfold && sim.unfold.mode !== 'open'));
  if (m === 'paused') menus.setPlace(bout ? boutName(bout) : sim.level.name);
}

/** Starts or resumes play. Called from a click or tap, which is what lets audio, pointer lock and fullscreen start. */
export function play(): void {
  sound.start();
  input.requestLock();
  if (!started) {
    setStarted(true);
    if (!bout) hud.say(sim.level.name, 2.2);
    sound.music(stage.music);
    sound.prefetch(bossTheme()); // (ready for the fight)
    sound.play('ready');
    if (bout) boutBegins();
    else beginChapter();
    // A mission: READY, and he beams in, before anything moves
    if (!bout && (beamsIn(chapter) || beamHome)) {
      setBeamT(0);
      hud.setReady(true);
    }
    beamHome = false;
  }
  setMode('playing');
}

export function pause(): void {
  if (mode !== 'playing') return;
  setMode('paused');
  if (document.pointerLockElement) document.exitPointerLock();
}

/** The first lines of a chapter. */
function beginChapter(): void {
  if (chapter === 'prologue') {
    dialogue.radio(PROLOGUE.start);
    hud.note(...HINTS.start, 6, '#9fd8ff');
  } else if (chapter === 'mission1') {
    dialogue.radio(MISSION1.start);
    hud.note(`MISSION ${missionNumber('mission1')}`, 'after VERTEX. Step on the coils it leaves; jump the red shockwaves', 6, '#c8f040');
  } else if (chapter === 'mission2') {
    dialogue.radio(MISSION2.start);
    hud.note(`MISSION ${missionNumber('mission2')}`, 'stay ahead of the cut', 4, '#ff5a6a');
    sim.startSweep();
  } else if (chapter === 'mission3') {
    dialogue.radio(MISSION3.start);
    hud.note(`MISSION ${missionNumber('mission3')}`, 'down through the sea caves to its dome · every power pylon you break thins its shell', 4, '#5fe0ff');
  } else if (chapter === 'mission4') {
    dialogue.radio(MISSION4.start);
    hud.note(`MISSION ${missionNumber('mission4')}`, "go up in the dark: stay out of the light", 4, '#ffcf3a');
  } else if (chapter === 'mission5') {
    dialogue.radio(MISSION5.start);
    hud.note(`MISSION ${missionNumber('mission5')}`, 'find Pip: shoot a lantern to light it, and stay in the light', 6, '#b8f0d8');
  } else if (chapter === 'mission6') {
    dialogue.radio(MISSION6.start);
    hud.note(`MISSION ${missionNumber('mission6')}`, 'walk into a gold pad on a wall: that wall is down, and everything loose falls', 6, '#b080ff');
  } else if (chapter === 'walker') {
    dialogue.radio(WALKER.start);
    hud.note(`MISSION ${missionNumber('walker')}`, `fire: its guns · ${keysFor(settings.keys, 'blast')}: the cannon · ${keysFor(settings.keys, 'blade')} / R1: ROCKETS · ${keysFor(settings.keys, 'line')} / L1: STOMP (in the air: DIVE) · hold ${keysFor(settings.keys, 'jump')}: BOOST · ${keysFor(settings.keys, 'slide')}: DASH (hold: SKATE) · ${keysFor(settings.keys, 'use')} / Y: GRAB a car, again: THROW it`, 9, '#ff8a3a');
  } else if (chapter === 'railyard') {
    dialogue.radio(RAILYARD.start);
    hud.note(`MISSION ${missionNumber('railyard')}`, `jump onto a rail · ${keysFor(settings.keys, 'jump')} + stick left/right: hop rails · ${keysFor(settings.keys, 'jump')}: jump · ${keysFor(settings.keys, 'slide')}: kneel & boost · ${keysFor(settings.keys, 'line')}: swing`, 7, '#7af0ff');
  } else if (chapter === 'vantage') {
    dialogue.radio(VANTAGE.start);
    hud.note(`MISSION ${missionNumber('vantage')}`, 'some things are only true from one place', 5, '#f4b8d8');
  } else if (chapter === 'mission7') {
    dialogue.radio(MISSION7.start);
    hud.note(`MISSION ${missionNumber('mission7')}`, "what isn't drawn isn't there: mind which side of the sheet you're on", 5, '#40ffd0');
  } else if (chapter === 'depthworks') {
    dialogue.radio(DEPTHWORKS.start);
    hud.note(`MISSION ${missionNumber('depthworks')}`, 'fire: the green viewport · blast: the magenta one · only on the pale panels', 6, '#9adfff');
  } else if (chapter === 'mission8') {
    dialogue.radio(MISSION8.start);
    hud.note(`MISSION ${missionNumber('mission8')}`, 'through the crack, and behind everything · nothing back here but wire', 5, '#9fb0ff');
  } else if (chapter === 'sortie') {
    dialogue.radio(SORTIE.start);
    hud.note(`MISSION ${missionNumber('sortie')}`, 'across the void, the long way round', 5, '#8cc8ff');
  } else if (chapter === 'mission9') {
    dialogue.radio(MISSION9.start);
    hud.note(`MISSION ${missionNumber('mission9')}`, 'the middle of everything', 5, '#ffffff');
  } else if (chapter === 'homecoming') {
    // The workshop's been cut out of the world; the Hauler's ramp isn't down yet
    sim.cullGroup(WORKSHOP_GROUP);
    sim.cullGroup(RAMP_GROUP, 'hidden');
    toldNotYet = false;
    arriving = null;
    dialogue.radio(HOMECOMING.start);
    hud.note('HOME', 'back to the workshop', 4, '#ffb070');
  } else if (chapter === 'hauler') {
    // (Back from a boss with something of theirs: Rivet fits it first, and says the rest after)
    welcome(arriving === 'homecoming' ? HAULER.arrive : arriving === 'mission3' ? HAULER.back3 : arriving === 'mission4' ? HAULER.back4 : arriving === 'mission6' ? HAULER.back6 : arriving === 'mission7' ? HAULER.back7 : arriving === 'mission5' ? HAULER.back5 : arriving === 'depthworks' ? HAULER.backDepth : arriving === 'mission8' ? HAULER.back8 : arriving === 'walker' ? HAULER.backWalker : arriving === 'vantage' ? HAULER.backVantage : arriving === 'railyard' ? HAULER.backRail : arriving === 'mission9' ? HAULER.back9 : []);
    if (arriving === 'sortie') startRepair();
    arriving = null;
    // CLIP's wall on the beach, once you can dash through it
    if (save.done.includes('mission7')) sim.restoreGroup('clipwallBeach');
    if (bookOpen() && !save.met.includes('sketchbook')) hud.note('THE SKETCHBOOK', 'CULL has been drawing · it’s on an easel, down by the water', 7, '#ffd23f');
    if (!save.met.includes('hauler')) hud.note('THE HAULER', `the new home base · talk to Rivet with ${useKey()}`, 5, '#2aa8a0');
  } else if (chapter === 'hub') {
    welcome(arriving === 'prologue' ? HUB.arrive : []);
    if (arriving === 'sortie') startRepair();
    arriving = null;
    if (!save.met.includes('rivet')) hud.note("RIVET'S WORKSHOP", `walk up to Rivet and press ${useKey()} to talk`, 5, '#9fd8ff');
  }
}

/** Home: the welcome-back lines, or, with something to see to at the bench, he stands by Rivet and the lines wait for it. */
function welcome(lines: Line[]): void {
  if (!save.fitting.length) {
    if (lines.length) dialogue.radio(lines);
    return;
  }
  afterFit = lines;
  const rivet = sim.level.npcs?.find((n) => n.id === 'rivet');
  if (!rivet) return;
  // Beside his bench (it's in front of him), facing him
  const p = sim.player;
  p.pos = { x: rivet.pos.x + 2.6, y: rivet.pos.y, z: rivet.pos.z + 1.2 };
  p.vel = { x: 0, y: 0, z: 0 };
  p.yaw = Math.atan2(2.6, 1.2);
  p.pitch = 0;
  p.grounded = true; // (stood on the floor: the action waits through the fitting, so nothing else would say so)
}

/** The opening crawl, then the Prologue. */
export function newGame(slot: Slot, difficulty: Difficulty): void {
  openFile(slot);
  // From the very start: everything won in the story goes (the range's best time and the settings stay)
  Object.assign(save, { ...emptySave(), difficulty, rangeBest: save.rangeBest, seekBest: save.seekBest, ballBest: save.ballBest, records: save.records, cards: save.cards, skins: save.skins, skin: save.skin });
  storeSave(save);
  sound.music(null);
  setMode('crawl');
  dialogue.crawl(CRAWL, () => {
    goTo('prologue');
  });
}

/** Puts a file on the table: what's played from now on is it. */
function openFile(slot: Slot): void {
  if (slot === currentSlot()) return;
  pickSlot(slot);
  Object.assign(save, emptySave(), loadSave(slot));
  dress(sim.arsenal.equipped); // (its suit)
}

export function continueGame(slot?: Slot): void {
  if (slot) openFile(slot);
  goTo(save.chapter ?? 'prologue');
}

/** Aboard the Hauler: Act 1 is over. A card on black, then the new home base. */
export function endAct1(): void {
  if (!save.done.includes('homecoming')) save.done.push('homecoming');
  save.chapter = 'hauler';
  storeSave(save);
  dialogue.clear();
  sound.music(null);
  setMode('crawl');
  if (document.pointerLockElement) document.exitPointerLock();
  dialogue.crawl(ACT2_CRAWL, () => {
    arriving = 'homecoming';
    goTo('hauler');
  });
}

/** Pip's gone into the fog: Act 2 is over. A card on black, then the marsh. */
export function endAct2(): void {
  dialogue.clear();
  sound.music(null);
  setMode('crawl');
  if (document.pointerLockElement) document.exitPointerLock();
  dialogue.crawl(ACT3_CRAWL, () => {
    goTo('mission5');
  });
}

/** Act 3 is over: a card on black, then the backface. */
export function startAct4(): void {
  dialogue.clear();
  sound.music(null);
  setMode('crawl');
  if (document.pointerLockElement) document.exitPointerLock();
  dialogue.crawl(ACT4_CRAWL, () => {
    goTo('mission8');
  });
}

/** CULL is seen. Out of its lens, and into the white place where it was all drawn (src/play/ending.ts). */
export function ending(): void {
  goTo('finish', { name: '', back: '#fff' }); // (white into white)
}

/** The last card: what Pip took, and who finished what. Then home. */
export function lastCard(photo: string, you: number, cull: number, all: number): void {
  setMode('crawl');
  if (document.pointerLockElement) document.exitPointerLock();
  const el = document.getElementById('crawl')!, none = you + cull === all;
  el.classList.add('over');
  dialogue.crawl([
    `<span class="photo"><img src="${photo}" alt="" /><i>all of us. front and back.</i></span>`,
    'THE END',
    `<small>FINISHED BY YOU ${you}${cull ? ` · BY CULL ${cull}` : ''}${none ? ' · NOTHING MISSED' : ''}</small>`,
  ], () => {
    el.classList.remove('over');
    goHome();
  }, 'PRESS TO GO HOME');
}

function goHome(): void {
  arriving = replaying ? null : 'mission9';
  goTo('hub');
}

/** Out to the title screen. */
export function toTitle(): void {
  if (document.pointerLockElement) document.exitPointerLock();
  dialogue.clear();
  dialogue.muted = false;
  feel.clear();
  sound.music('title');
  setMode('title');
}

// (Changed from elsewhere)
export function setAfterFit(to: typeof afterFit): typeof afterFit { return (afterFit = to); }
export function setArriving(to: typeof arriving): typeof arriving { return (arriving = to); }
export function setToldNotYet(to: typeof toldNotYet): typeof toldNotYet { return (toldNotYet = to); }
export function setBeamHome(to: typeof beamHome): typeof beamHome { return (beamHome = to); }
