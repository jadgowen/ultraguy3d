// Flying: the sortie, and the fall (src/flight), a frame at a time.
import { BOSS_D, LEGS } from '../flight/course';
import { FLIGHT_STEP, type FlightEvent, FlightSim, GLIDER, GUNS } from '../flight/flight';
import { FlightView } from '../render/flight/view';
import { FALL, FallScene, fallLines } from '../render/fall';
import { AMBUSH } from '../flight/ambush';
import { SPEED_LINES } from '../render/speedLines';
import { type Line, SORTIE } from '../story/script';
import { keysFor } from '../keys';
import { storeSave } from '../save';
import { padTurnRate } from '../settings';
import { rumble } from '../gamepad';
import { camera, debug, dialogue, drawFrame, flightHud, hud, input, renderer, save, settings, sound, speedLines, veil } from './stage';
import { bout, heroGltf, replaying, said, stageRoot } from './load';
import { boutLine, boutTime, finishBout, resetBout, rulesNow } from './bout';
import { goTo } from './loading';
import { pause, playing, setArriving } from './flow';
import { menuInput } from './menus';
import { fov } from './camera';

/** The sortie: the UltraGlider's flight, run instead of the sim on foot (src/flight/). */
export let flight: { sim: FlightSim; view: FlightView; acc: number; roll: boolean; blast: boolean; wonAt: number | null; crashes: number; fall: FallScene | null; cue: number } | null = null;

/** Into the UltraGlider (the sortie), or out of it. */
export function setFlight(on: boolean, only: 'plain' | 'ex' | null = null): void {
  if (on && !flight) {
    flight = { sim: new FlightSim(), view: new FlightView(), acc: 0, roll: false, blast: false, wonAt: null, crashes: 0, fall: null, cue: 0 };
    // Every shader made now, before take-off: nothing stutters the first time it shows
    flight.view.warm(renderer, camera);
    flightHud.setLegs(LEGS.filter((l) => l.d < BOSS_D).map((l) => ({ name: l.name, at: l.d / BOSS_D })).concat([{ name: 'SKYBOX', at: 1 }]));
  } else if (!on && flight) {
    flight.view.dispose();
    flight.fall?.dispose();
    veil.style.opacity = '0';
    document.body.classList.remove('cinema');
    flight = null;
    hud.setBoss(null);
    camera.fov = fov;
    camera.far = 500;
    camera.updateProjectionMatrix();
  }
  if (on && flight) {
    // (SKYBOX again: only its leg)
    flight.sim = only ? new FlightSim(Math.random, 4, only) : new FlightSim();
    flight.acc = 0;
    flight.wonAt = null;
    flight.crashes = 0;
    flight.fall?.dispose();
    flight.fall = null;
    flight.cue = 0;
    if (stageRoot) stageRoot.visible = false;
  }
  flightHud.show(on);
  input.bladeOnPad = on || input.bladeOnPad;
  document.body.classList.toggle('blade', on);
}

/** A frame of the flight: input, steps, what happened, the HUD, and the picture. */
export function flightFrame(dt: number): void {
  const fl = flight!;
  const fs = fl.sim;
  if (fl.fall) return fallFrame(dt);
  fs.rules = rulesNow();
  if (playing) dialogue.tick(dt);
  const talking = playing && dialogue.talking;
  document.body.classList.toggle('talking', talking);
  if (playing && talking) {
    const f = input.read(dt, padTurnRate(settings));
    if (f.pausePressed) pause();
    if (f.jumpPressed || f.firePressed || f.usePressed || input.padFrame?.pressed.has('A')) dialogue.advance();
    fl.acc = 0;
  } else if (playing) {
    const f = { ...input.read(dt, padTurnRate(settings)), ...(debug.input ?? {}) };
    if (f.pausePressed) pause();
    if (f.mutePressed) hud.note(sound.toggleMute() ? 'SOUND OFF' : 'SOUND ON', `${keysFor(settings.keys, 'mute')} to toggle`, 1);
    fl.roll ||= f.jumpPressed;
    fl.blast ||= f.blastPressed;
    // The mouse flies it too: a nudge, a metre for every 30 pixels (up is up, unless you've inverted it)
    const flip = settings.invertY ? -1 : 1;
    const steps = Math.max(1, Math.floor((fl.acc + dt) / FLIGHT_STEP));
    const nx = (f.lookX * 0.035) / steps;
    const ny = (-(f.lookY * 0.035) * flip) / steps;
    // The pad's right stick steers as well as the left
    const sx = Math.max(-1, Math.min(1, f.moveX + (f.padLookX ? Math.sign(f.padLookX) * Math.min(1, Math.abs(f.padLookX) * 30) : 0)));
    const sy = Math.max(-1, Math.min(1, f.moveZ - (f.padLookY ? Math.sign(f.padLookY) * Math.min(1, Math.abs(f.padLookY) * 30) * flip : 0)));
    fl.acc += dt;
    while (fl.acc >= FLIGHT_STEP) {
      fs.step({ steerX: sx, steerY: sy, nudgeX: nx, nudgeY: ny, fireHeld: f.fireHeld, blastPressed: fl.blast, blastHeld: f.blastHeld, rollPressed: fl.roll, boostHeld: f.slideHeld, brakeHeld: f.meleeHeld }, FLIGHT_STEP);
      fl.roll = fl.blast = false;
      fl.acc -= FLIGHT_STEP;
    }
    if (debug.input) debug.input = { ...debug.input, jumpPressed: false, firePressed: false, blastPressed: false };
  } else {
    menuInput(dt);
    fl.acc = 0;
  }
  const events = fs.drain();
  if (bout) {
    if (playing && fs.boss && !['approach', 'dying', 'dead'].includes(fs.boss.phase) && !fs.glider.crashed) boutTime(dt);
    hud.setScore(boutLine());
  }
  fl.view.events(events, fs);
  for (const e of events) flightEvent(e);
  // CULL's ambush: Rivet sees it going badly
  const am = fs.ambush;
  if (am?.arrived && playing && am.down <= 0) {
    if (am.t > AMBUSH.calm + 7 && !said.has('cullArmy')) {
      said.add('cullArmy');
      dialogue.radio(SORTIE.cullArmy);
    }
    if (fs.glider.shield < GLIDER.shield * 0.45 && !said.has('cullShield')) {
      said.add('cullShield');
      dialogue.radio(SORTIE.cullShield, true);
    }
  }
  // Won: a moment flying on into the open, then home (but past SKYBOX there's CULL: the fall goes home instead)
  if (fl.wonAt !== null && playing && !fs.ambush) {
    fl.wonAt += dt;
    if (bout) {
      if (fl.wonAt >= 4) finishBout();
    } else if (fl.wonAt >= 7) {
      if (!save.done.includes('sortie')) save.done.push('sortie');
      save.bolts += fs.hits;
      save.chapter = 'hub';
      storeSave(save);
      setArriving(replaying ? null : 'sortie');
      goTo('hub');
      return;
    }
  }
  const g = fs.glider;
  flightHud.set({ shield: g.shield, max: GLIDER.shield, meter: g.meter, spent: g.spent, hits: fs.hits, ace: fs.ace, blastReady: g.blastWait <= 0 });
  flightHud.progress(g.d / BOSS_D, fs.chain, playing ? dt : 0);
  const bar = fs.bossBar();
  // SKYBOX unfolded into its net: its last stand, and its music's
  if (fs.boss?.phase === 'net') sound.lastPhase();
  // (CULL's bar: full, and it stays full)
  const heart = fs.heartBar();
  hud.setBoss(bar ? { name: bout?.ex ? 'SKYBOX EX' : 'SKYBOX', ...bar } : heart ? { name: 'THE COLLECTOR', ...heart } : am?.arrived && am.down <= 0 ? { name: 'CULL', hp: 1, max: 1 } : null);
  // (Drawn where things will be by now, between the sim's steps: smooth whatever the screen's rate)
  fl.view.frame(fs, playing ? dt : 0, fs.time, camera, playing && !talking ? fl.acc : 0);
  // The glider's boost: its cruise is no lines, its full boost is all of them
  const flown = SPEED_LINES.from + ((g.speed - 36) / 20) * (SPEED_LINES.full - SPEED_LINES.from);
  speedLines.update(dt, flown, playing && !talking && settings.speedLines);
  drawFrame(() => {
    renderer.clear();
    camera.layers.set(0);
    renderer.render(fl.view.scene, camera);
  });
}

/** The fall, after CULL's ambush: the lines on their cues; home at the end, where Rivet brings him back. */
function fallFrame(dt: number): void {
  const fl = flight!;
  const fall = fl.fall!;
  if (playing) {
    dialogue.tick(dt);
    const f = input.read(dt, padTurnRate(settings));
    if (f.pausePressed) pause();
    fall.frame(dt, camera);
    while (fl.cue < FALL.cues.length && fall.time >= FALL.cues[fl.cue].at) dialogue.radio(fallLines(FALL.cues[fl.cue++].id), true);
    if (fall.time >= FALL.beam && fall.time - dt < FALL.beam) {
      sound.play('chargeShot', { volume: 0.8, rate: 0.5 });
      sound.play('zap', { volume: 0.7, rate: 0.6 });
    }
  } else menuInput(dt);
  veil.style.background = '#ffffff';
  veil.style.opacity = String(fall.white);
  document.body.classList.toggle('talking', playing && dialogue.talking);
  if (fall.done && playing) {
    const fs = fl.sim;
    if (!save.done.includes('sortie')) save.done.push('sortie');
    save.bolts += fs.hits;
    save.chapter = 'hub';
    storeSave(save);
    setArriving('sortie');
    dialogue.clear();
    goTo('hub', { name: '', back: '#000' }); // (out of the black, as Rivet starts talking)
    return;
  }
  drawFrame(() => {
    renderer.clear();
    camera.layers.set(0);
    renderer.render(fall.scene, camera);
  });
}

/** What happened in the flight: sounds, lines, notes. */
function flightEvent(e: FlightEvent): void {
  const fl = flight!;
  const ear = camera.position;
  const say = (lines: Line[] | undefined, now = false) => lines && dialogue.radio(lines, now);
  switch (e.type) {
    case 'fire': sound.play('shoot', { volume: 0.18, rate: 1.5 + Math.random() * 0.15 }); break;
    case 'blast': sound.play('chargeShot', { volume: 0.55, rate: 1.3 }); break;
    case 'boom': sound.play('explode', { volume: e.small ? 0.35 : 0.6, rate: e.small ? 1.35 : 1, at: e.at, listener: ear }); break;
    // Lock-on: a rising tick per target painted; the volley, a rush of launches
    case 'lock': sound.play('select', { volume: 0.5, rate: 1.1 + e.n * 0.12 }); break;
    case 'volley':
      sound.play('chargeShot', { volume: 0.5, rate: 1.6 });
      sound.play('whoosh', { volume: 0.6, rate: 1.5 });
      rumble(input.padDevice, 160, 0.4, 0.3);
      break;
    // A near miss: a whoosh past, a thrum, the meter back
    case 'nearMiss':
      sound.play('whoosh', { volume: 0.75, rate: 1.7 });
      hud.say('NEAR MISS +BOOST', 0.7);
      rumble(input.padDevice, 90, 0.2, 0.35);
      break;
    case 'roll': sound.play('whoosh', { volume: 0.7, rate: 1.2 }); break;
    case 'boost': sound.play('whoosh', { volume: 0.6, rate: 0.6 }); break;
    case 'craftHit': case 'bossHit': sound.play('hit', { volume: 0.35, rate: 1.3 }); break;
    case 'craftKilled':
      sound.play('enemyDie', { volume: 0.6, at: e.at, listener: ear });
      sound.play('explode', { volume: 0.35, rate: 1.4, at: e.at, listener: ear });
      break;
    case 'enemyFire': sound.play('enemyShot', { volume: 0.3, at: e.at, listener: ear }); break;
    case 'deflect': sound.play('deflect', { volume: 0.7 }); break;
    case 'clank': sound.play('punchBlock', { volume: 0.25, rate: 1.4 }); break;
    case 'hurt':
      if (bout) bout.hits++;
      sound.play('hurt', { volume: 0.8 });
      flightHud.hurt();
      break;
    case 'scrape': sound.play('crumble', { volume: 0.6, rate: 1.4 }); break;
    case 'ring':
      sound.play('pickup', { volume: 0.7, rate: 1.3 });
      hud.say('+SHIELD', 0.8);
      break;
    // Rings do your guns good: every third one, they're up a step
    case 'guns':
      hud.say(e.gun >= GUNS.top ? 'LASERS: HYPER!' : 'LASERS: TWIN!', 1.4);
      sound.play('checkpoint', { volume: 0.7, rate: 1.3 });
      if (!said.has('guns')) { said.add('guns'); say(SORTIE.guns); }
      break;
    case 'shipDown':
      hud.say('COLLECTOR DOWN!', 2.2);
      sound.play('explode', { volume: 1, rate: 0.5 });
      sound.play('crumble', { volume: 0.9, rate: 0.5 });
      rumble(input.padDevice, 700, 0.8, 0.8);
      say(SORTIE.shipDown, true);
      break;
    case 'cue': say(SORTIE[e.id]); break;
    case 'leg': hud.note(e.name, '', 2.5, '#8cc8ff'); break;
    case 'crashed':
      fl.crashes++;
      sound.play('die', { volume: 0.9 });
      sound.play('explode', { volume: 0.9, rate: 0.7 });
      say(SORTIE.crash, true);
      break;
    case 'respawned':
      if (bout?.rush) return finishBout(true);
      if (bout) resetBout();
      hud.note(LEGS[fl.sim.leg].name, 'go again', 2, '#8cc8ff'); break;
    case 'ace':
      hud.say('ACE!', 2.5);
      sound.play('checkpoint', { volume: 0.8 });
      say(SORTIE.ace);
      break;
    case 'skyboxIntro':
      hud.say('SKYBOX', 2.2);
      sound.music('boss_skybox');
      if (!said.has('skyIntro')) {
        said.add('skyIntro');
        say([...SORTIE.intro, ...SORTIE.tiles], true);
      }
      break;
    case 'tileOpen': sound.play('door', { volume: 0.5, rate: 1.6 }); break;
    case 'tileBroken': sound.play('explode', { volume: 0.8, rate: 0.9 }); break;
    case 'faceFalls':
      sound.play('crumble', { volume: 1, rate: 0.6 });
      say(SORTIE.falls, true);
      break;
    case 'coreOpen': if (!said.has('skyCore')) { said.add('skyCore'); say(SORTIE.core); } break;
    case 'horizon': sound.play('zap', { volume: 0.6, rate: 0.55 }); break;
    case 'chain': sound.play('pickup', { volume: 0.35, rate: 0.9 + Math.min(12, e.n) * 0.08 }); break;
    case 'chainEnd':
      flightHud.chainDone(e.n, e.bonus);
      sound.play('checkpoint', { volume: 0.45, rate: 1.4 });
      break;
    case 'stripClear':
      hud.say(`STRIP! +${e.bonus}`, 1.2);
      sound.play('checkpoint', { volume: 0.6, rate: 1.2 });
      break;
    case 'seeker':
      sound.play('select', { volume: 0.5, rate: 1.8, at: e.at, listener: camera.position });
      if (!said.has('seeker')) {
        said.add('seeker');
        say(SORTIE.seeker);
      }
      break;
    case 'swatted': sound.play('deflect', { volume: 0.8, rate: 0.8 }); break;
    case 'launch': sound.play('door', { volume: 0.5, rate: 1.4, at: e.at, listener: camera.position }); break;
    case 'sunOut':
      sound.play('explode', { volume: 1, rate: 0.7 });
      sound.play('glitch', { volume: 0.8, rate: 0.6 });
      say(SORTIE.sunOut, true);
      break;
    case 'netOpen': if (!said.has('skyNet')) { said.add('skyNet'); say(SORTIE.net); } break;
    case 'starHop': sound.play('select', { volume: 0.25, rate: 2.2 }); break;
    case 'netWind':
      sound.play('chargeShot', { volume: 0.6, rate: 0.6 });
      if (!said.has('netWind')) { said.add('netWind'); say(SORTIE.netWind); }
      break;
    case 'netRush': sound.play('whoosh', { volume: 1, rate: 0.5 }); break;
    case 'netPast':
      sound.play(e.hit ? 'crumble' : 'whoosh', { volume: 0.9, rate: e.hit ? 0.8 : 0.8 });
      if (e.hit && !said.has('netHit')) { said.add('netHit'); say(SORTIE.netHit); }
      break;
    case 'netHalf': say(SORTIE.netHalf, true); break;
    case 'horizonHit': sound.play('glitch', { volume: 0.7 }); break;
    case 'skyboxHalf': say(SORTIE.half, true); break;
    case 'skyboxDown':
      sound.play('explode', { volume: 1, rate: 0.6 });
      say(SORTIE.down, true);
      break;
    case 'skyboxGone':
      sound.play('explode', { volume: 1, rate: 0.5 });
      sound.music('victory');
      break;
    case 'cullArrives':
      if (!said.has('cullCame')) {
        said.add('cullCame');
        hud.say('CULL', 2.5);
        sound.music('finalboss');
        sound.play('glitch', { volume: 1, rate: 0.5 });
        say(SORTIE.cull, true);
      } else sound.play('glitch', { volume: 0.5, rate: 1.4, at: e.at, listener: ear });
      break;
    case 'cullBlink':
      sound.play('glitch', { volume: 0.6, rate: 1.8, at: e.at, listener: ear });
      if (e.hit && !said.has('cullBlink')) {
        said.add('cullBlink');
        say(SORTIE.cullBlink);
      }
      break;
    case 'cullFire': sound.play('zap', { volume: 0.45, rate: 0.7, at: e.at, listener: ear }); break;
    case 'cullSelect':
      sound.play('select', { volume: 1, rate: 0.6 });
      hud.note('SELECTED', '', 3, '#ff3a3a');
      say(SORTIE.cullSelect, true);
      break;
    case 'shotDown':
      sound.music(null);
      sound.play('die', { volume: 1 });
      sound.play('explode', { volume: 1, rate: 0.5 });
      sound.play('crumble', { volume: 0.8, rate: 0.6 });
      hud.setBoss(null);
      say(SORTIE.shotDown, true);
      break;
    case 'fallen':
      // Thrown clear, falling: the fall takes over
      fl.fall = new FallScene(heroGltf);
      fl.cue = 0;
      flightHud.show(false);
      hud.setBoss(null);
      document.body.classList.add('cinema');
      sound.play('explode', { volume: 0.8, rate: 0.4 });
      break;
    case 'won':
      fl.wonAt = 0;
      hud.say(bout ? 'SKYBOX: BEATEN' : 'MISSION COMPLETE!', 4);
      if (bout) break;
      hud.note('HITS', String(fl.sim.hits), 4, fl.sim.ace ? '#ffd23f' : '#8cc8ff');
      say(SORTIE.won);
      break;
  }
}
