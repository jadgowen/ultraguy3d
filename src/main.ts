// Ultraguy 3D: where it starts, and what happens every frame. Runs the sim at a fixed step and shows what it reports.
// The rest of it's in src/play/: what's always there (stage), a level and all that comes with it (load), playing, pausing and
// the title (flow), the camera and the films (camera, shots, bossFilms), what's drawn and what the HUD says (drawn, readouts),
// home, the bench, the story's triggers, flying; and what every event looks and sounds like (cues/).
import * as THREE from 'three';
import { BOOM } from './game/camera';
import { railHeading } from './game/grind';
import { applyLook, inWater } from './game/player';
import { DEATH_TIME, Sim } from './game/sim';
import { OVERDRIVE } from './game/overdrive';
import { soundscape } from './play/soundscape';
import { WALKER as WALKER_GAME } from './game/walker';
import { SHARPEN } from './render/unfold';
import { VOID } from './game/cullArena';
import { trophiesToHang } from './game/home';
import { bossCentre } from './game/boss';
import { HERO_FILE } from './render/modelContract';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { loadModel } from './render/models';
import { VIEW_LAYER } from './render/viewmodel';
import { BEAM_TOTAL, beamHolds, beamOutAt, beamsOut, heroFormed, heroStays } from './game/beamin';
import { HELD_TOOLS } from './game/tools';
import { keysFor } from './keys';
import { frameDue, mouseSensitivity, padTurnRate, storeSettings } from './settings';
import { setRumble } from './gamepad';
import { beat } from './render/calm';
import {
  AIM, STEP, airBursts, arcs, arm, beam, camera, cockpit, comforts, debris, debug, dialogue, drawFrame, feel, finale, hero, heroMuzzle,
  heroSwirl, hud, impacts, input, muzzleAt, partNow, particles, post, renderer, rowsNow, save, scene, setRows, settings, sharpness,
  slashArc, slashWaves, sound, speedLines, titleScene, veil, view, walkerModel,
} from './play/stage';
import {
  NOWHERE, arenaMeshes, beamT, beamedOut, bout, build, chapter, fit, floorUnder, followSun, goalMesh, loadChapter, meshBossMesh, miniMeshes,
  scenery, setBeamT, setBeamedOut, setHeroGltf, setWarming, sim, stage, stills, storyMeshes, theEnd, underwater, unfoldMeshes, updateLead,
  viewportMeshes, walkerToys, warming, wasUnder,
} from './play/load';
import { inStageNow, mode, pause, play, playing, setMode, toTitle } from './play/flow';
import { menuInput, menus } from './play/menus';
import { REPAIR, repair, startFit, stepFit, stepRepair, useKey } from './play/bench';
import { USE_LABELS } from './play/story';
import { aimHeld, aimK, boomDistance, placeCamera, setAimHeld, setNear, sideK } from './play/camera';
import { flight, flightFrame } from './play/fly';
import { readouts } from './play/readouts';
import { drawn } from './play/drawn';
import { goTo, loadingFrame } from './play/loading';
import { nudge } from './play/nudge';
import { photoFrame } from './play/photo';
import { boutFrame, closeBook, rulesNow } from './play/bout';
import { cardsFrame } from './play/cards';
import { bossFilms } from './play/bossFilms';
import { haulerComing } from './play/hauler';
import { blend, holdStep, stepFrom, stepView } from './play/steps';
import { present } from './play/cues/present';
import { killStopWait, setKillStopWait, ultraKey } from './play/cues/blows';
import { bossRoots, finaleCue } from './play/cues/cull';

const AIM_ASSIST = 0.07; // radians (about 4 degrees) a target can be off the crosshair and still pull shots
const AIM_FRICTION = { angle: 0.12, factor: 0.55 }; // looking slows to this over a target
/** Venting in third person: steam off the barrel, a puff every so often. */
let steamWait = 0;
const steamAt = new THREE.Vector3();
/** Fire held this frame (the walker's arm cannons spin up). */
let fireHeldNow = false;
let brokenSmoke = 0;
let brokenSpark = 1;

build(stage, new Sim(NOWHERE));
setMode('title');

// Ultraguy's model for third person. ?model=simple in the address keeps the simple one.
if (new URLSearchParams(location.search).get('model') !== 'simple') {
  menus.setLoading(true);
  void loadModel(HERO_FILE).then((gltf) => {
    if (gltf) {
      hero.useModel(gltf);
      // His own studio light to reflect (a soft room, made once)
      const pmrem = new THREE.PMREMGenerator(renderer);
      const room = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
      hero.setEnvironment(room);
      titleScene.useModel(gltf, room);
      pmrem.dispose();
    }
    setHeroGltf(gltf);
    if (gltf && sim.boss?.kind === 'mesh') meshBossMesh.useModel(gltf); // (the stage was up before he was)
    menus.setLoading(false);
  });
}

// Audio can only start after a click or tap: the first one on the menus starts the title music.
document.getElementById('menu')!.addEventListener('pointerdown', () => {
  sound.start();
  if (mode === 'title') sound.music('title');
});

addEventListener('keydown', () => {
  if (mode !== 'title') return;
  sound.start();
  sound.music('title');
});

// The crawl: a click or a key press shows it all, then begins
document.getElementById('crawl')!.addEventListener('pointerdown', () => dialogue.advance());

addEventListener('keydown', (e) => {
  if (mode === 'crawl' && !e.repeat && e.code !== 'Escape') dialogue.advance();
  if ((mode === 'missions' || mode === 'bench') && e.code === 'Escape') play();
  if (mode === 'sketchbook' && e.code === 'Escape' && !e.repeat) closeBook();
});

input.onLockChange = (locked) => {
  if (!locked) pause(); // Esc released the lock
};

input.onPause = pause;
/** Sparks off the floor while he slides: this many a second (and the part of the next one due). */
const SLIDE_SPARKS = 70;
let slideSparks = 0;

// --- Fixed-step simulation ---
// Presses are held until a step uses them: at high refresh rates some frames run no step.
let pendingJump = false;
let pendingFire = false;
let pendingBlast = false;
let pendingSlide = false;
let pendingUse = false;
let pendingMelee = false;
let pendingLine = false;
let pendingUltra = false;
let last = performance.now();
let acc = 0;
/** On stairs: how far he's drawn from where he is, so he goes up and down them smoothly. */
let stairs = 0;

if (import.meta.env.DEV) {
  Object.assign(window, {
    __ug: {
      get stills() { return stills; },
      get sim() { return sim; }, // the current stage's (it changes when you pick another)
      debug, get end() { return theEnd; }, renderer, scene, sound, settings, save, hero, post, start: play, pause, loadChapter, goTo, dialogue, toTitle, titleScene, setMode, get flight() { return flight; },
    },
  });
}

function frame(now: number): void {
  requestAnimationFrame(frame);
  // The frame-rate cap (OPTIONS): this refresh is skipped unless a frame's due (dt runs from the last one drawn)
  if (!frameDue(settings.frameCap, now, last)) return;
  const dt = Math.min(0.1, (now - last) / 1000), went = (now - last) / 1000;
  last = now;
  loadingFrame();
  if (mode === 'playing' && !document.hidden) setRows(rowsNow, settings.autoRes ? sharpness.frame(went, 1 / (settings.frameCap || 60)) : 1);
  renderer.shadowMap.needsUpdate = true;
  hud.tick(dt);
  soundscape(sound, sim, { mode, flying: !!flight, underwater: wasUnder, talking: dialogue.up });
  const page = mode !== 'title' && !flight ? sim.unfold : null;
  setRows(!page || page.mode === 'open' ? 0 : page.mode === 'flat' ? SHARPEN[0][1] : SHARPEN.filter(([t]) => page.t >= t).pop()![1], partNow);
  document.body.classList.toggle('page', !!page && page.mode !== 'open');
  // A pad plugged in: its options show (and on a phone, the title screen's notice goes: play on with the pad)
  document.body.classList.toggle('pad', !!navigator.getGamepads?.().some((g) => !!g));
  if (mode === 'title') {
    // The title: its own scene, and nothing of the game's
    menuInput(dt);
    acc = 0;
    holdStep();
    speedLines.update(dt, 0, false);
    titleScene.update(dt, camera.aspect);
    post.present(() => titleScene.render(renderer), titleScene.camera, { bloom: settings.bloom, outlines: false, ...comforts() });
    return;
  }
  if (mode === 'cards') {
    // FLIPSIDE: its own scene, too. (The beach waits)
    acc = 0;
    holdStep();
    speedLines.update(dt, 0, false);
    const table = cardsFrame(dt, camera.aspect);
    post.present(() => { renderer.clear(); renderer.render(table.scene, table.camera); }, table.camera, { bloom: settings.bloom, outlines: false, ...comforts() });
    return;
  }
  // (stopped where it is, and the camera let go)
  if (mode === 'photo' && photoFrame(dt)) return;
  if (flight) {
    flightFrame(dt);
    return;
  }
  if (playing) dialogue.tick(dt);
  const talking = playing && dialogue.talking;
  document.body.classList.toggle('talking', talking);
  document.body.classList.toggle('fitting', !!fit || !!repair || !!theEnd?.film);
  // Home from the fall: out of the black as Rivet starts talking
  if (repair && playing) veil.style.opacity = String(Math.max(0, Number(veil.style.opacity || 0) - dt * 0.45));
  input.useAvailable = playing && !talking && (sim.useTarget !== null || sim.walkerUse !== null || sim.illusionUse !== null);

  if (playing && talking) {
    // A conversation: the action waits; any press moves it on
    const f = { ...input.read(dt, padTurnRate(settings)), ...(debug.input ?? {}) };
    if (f.pausePressed) pause();
    if (f.jumpPressed || f.firePressed || f.usePressed || input.padFrame?.pressed.has('A')) dialogue.advance();
    if (debug.input) debug.input = { ...debug.input, jumpPressed: false, firePressed: false, usePressed: false };
    setAimHeld(false);
    acc = 0;
    holdStep(); // (held: drawn where he is)
  } else if (playing) {
    const f = { ...input.read(dt, padTurnRate(settings)), ...(debug.input ?? {}) };
    if (f.pausePressed) pause();
    // Aiming: the view closes in (cameraFrame), turning steadies, a pad's assist reaches further
    setAimHeld(!!f.aimHeld && sim.dying === 0 && !sim.cinema && !sim.finale);
    const steady = 1 - (1 - AIM.turn) * aimK;
    // Pads: shots bend toward a target near the crosshair, and looking slows over one.
    const assist = input.padActive && settings.aimAssist;
    sim.aimAssist = assist ? AIM_ASSIST * (1 + (AIM.assist - 1) * aimK) : 0;
    if (sim.dying === 0 && !(sim.unfold && sim.unfold.mode !== 'open')) {
      const flip = settings.invertY ? -1 : 1;
      applyLook(sim.player, f.lookX, f.lookY * flip, mouseSensitivity(settings) * steady);
      const slow = (assist && sim.onTarget(AIM_FRICTION.angle) ? AIM_FRICTION.factor : 1) * steady;
      // The right stick: already in radians for this frame
      if (f.padLookX || f.padLookY) applyLook(sim.player, f.padLookX, f.padLookY * flip, slow);
    }
    if (f.mutePressed) hud.note(sound.toggleMute() ? 'SOUND OFF' : 'SOUND ON', `${keysFor(settings.keys, 'mute')} to toggle`, 1);
    if (f.viewPressed) {
      settings.thirdPerson = !settings.thirdPerson;
      storeSettings(settings);
      hud.note(settings.thirdPerson ? 'THIRD PERSON' : 'FIRST PERSON', `${keysFor(settings.keys, 'view')} to switch`, 1);
    }
    if (f.shoulderPressed && settings.thirdPerson) {
      settings.leftShoulder = !settings.leftShoulder;
      storeSettings(settings);
    }
    pendingJump ||= f.jumpPressed;
    pendingFire ||= f.firePressed;
    pendingBlast ||= f.blastPressed;
    pendingSlide ||= f.slidePressed;
    pendingUse ||= f.usePressed;
    pendingMelee ||= f.meleePressed;
    pendingLine ||= f.linePressed;
    pendingUltra ||= f.ultraPressed;
    if (f.inspectPressed && !settings.thirdPerson) arm.inspect();
    // Beaming in: look round all you like, but nothing moves until he's here
    if (beamT !== null) {
      const before = beamT;
      setBeamT(beamT + dt);
      if (!heroFormed(before) && heroFormed(beamT)) {
        hud.setReady(false);
        hud.flashBeam();
        sound.play('zap', { volume: 0.5, rate: 1.7 });
        arm.land(12);
      }
      if (beamT >= BEAM_TOTAL) setBeamT(null);
    }
    // Home with something to fit: Rivet does it now
    startFit();
    stepFit(dt);
    stepRepair(dt);
    // Held while he beams in (and while Rivet fits him); a weakness hit freezes the action for a moment.
    if ((beamT !== null && beamHolds(beamT)) || fit || repair || theEnd?.film) {
      acc = 0;
      holdStep(); // (held: drawn where he is)
      pendingJump = pendingFire = pendingBlast = pendingSlide = pendingUse = pendingMelee = pendingLine = pendingUltra = false;
    } else if (view.hitStop > 0) view.hitStop -= dt;
    else acc += dt;
    setKillStopWait(Math.max(0, killStopWait - dt));
    while (acc >= STEP) {
      stepFrom.x = sim.player.pos.x;
      stepFrom.y = sim.player.pos.y;
      stepFrom.z = sim.player.pos.z;
      stepView.yaw = sim.player.yaw;
      stepView.pitch = sim.player.pitch;
      if (sim.boss?.spline) Object.assign(stepView, { ps: sim.boss.spline.ps, head: { ...sim.boss.spline.head } });
      sim.step(
        { moveX: f.moveX, moveZ: f.moveZ, jumpHeld: f.jumpHeld, jumpPressed: pendingJump, firePressed: pendingFire, blastPressed: pendingBlast, fireHeld: (fireHeldNow = f.fireHeld), slidePressed: pendingSlide, slideHeld: f.slideHeld, usePressed: pendingUse, meleePressed: pendingMelee, meleeHeld: f.meleeHeld, linePressed: pendingLine, ultraPressed: pendingUltra, aimHeld },
        STEP,
      );
      // (a stair: it's eased out below, not in the blend between steps)
      const stair = sim.player.stepped ?? 0;
      sim.player.stepped = 0;
      stepFrom.y += stair;
      stairs = Math.max(-0.9, Math.min(0.9, stairs - stair));
      stepView.yaw = sim.player.yaw - stepView.yaw;
      stepView.pitch = sim.player.pitch - stepView.pitch;
      pendingJump = pendingFire = pendingBlast = pendingSlide = pendingUse = pendingMelee = pendingLine = pendingUltra = false;
      acc -= STEP;
    }
    if (debug.input) debug.input = { ...debug.input, jumpPressed: false, firePressed: false, usePressed: false };
  } else {
    menuInput(dt);
    acc = 0;
    holdStep(); // (held: drawn where he is)
  }
  present();
  boutFrame();
  if (playing) nudge(dt);
  view.shake = Math.max(0, view.shake - dt);
  readouts(dt);
  // The Edge Blade: on pads, RB swings it; on phones, a CUT button
  const hasBlade = sim.tools.has('edgeBlade');
  // (In Rivet's walker: RB its rockets, LB its stomp)
  input.bladeOnPad = hasBlade || !!sim.walker;
  input.lineOnPad = sim.tools.has('rayLine') || !!sim.walker;
  document.body.classList.toggle('line', sim.tools.has('rayLine'));
  // The crosshair turns gold when the Ray Line has something to grab
  document.body.classList.toggle('line-ready', sim.tools.has('rayLine') && playing && sim.lineAim() >= 0);
  slashArc.update(playing ? dt : 0);
  slashWaves.update(sim.slashWaves, camera, performance.now() / 1000);
  airBursts.update(playing ? dt : 0);
  // Sparks shed off a wave as it flies
  if (playing) for (const w of sim.slashWaves) if (Math.random() < dt * 40) particles.burst({ x: w.pos.x, y: w.pos.y + (Math.random() - 0.5) * 2, z: w.pos.z }, ['#ffffff', '#ff5a6a'], 2, 1.5, 0.04, 0.25, 0);
  document.body.classList.toggle('blade', hasBlade);
  // From here it's drawing: he's drawn in between his last two steps (not across a teleport: a respawn, a
  // viewport, the end of a beam-in), and put back where the sim has him once the frame's drawn
  const here = sim.player.pos;
  const real = { x: here.x, y: here.y, z: here.z };
  const back = { yaw: 0, pitch: 0 };
  blend.at = Math.min(1, acc / STEP);
  const between = playing && Math.hypot(real.x - stepFrom.x, real.y - stepFrom.y, real.z - stepFrom.z) < 3;
  if (between) {
    const k = blend.at;
    here.x = stepFrom.x + (real.x - stepFrom.x) * k;
    here.y = stepFrom.y + (real.y - stepFrom.y) * k + stairs;
    here.z = stepFrom.z + (real.z - stepFrom.z) * k;
    // (a turn that big in one step isn't a turn: he's been put somewhere)
    if (Math.abs(stepView.yaw) < 0.1) back.yaw = stepView.yaw * (1 - k);
    if (Math.abs(stepView.pitch) < 0.1) back.pitch = stepView.pitch * (1 - k);
    sim.player.yaw -= back.yaw;
    sim.player.pitch -= back.pitch;
  }
  stairs *= Math.exp(-14 * dt);
  placeCamera(dt);
  if (theEnd) {
    theEnd.update(mode === 'paused' ? 0 : dt, camera, scene.fog as THREE.Fog | null);
    setNear(BOOM.near);
    theEnd?.place(camera);
  }
  // The blaster's heat, on its barrel
  arm.setOverdrive(sim.overdrive > 0);
  arm.setHeat(sim.heat, sim.overheated, sim.time, playing ? dt : 0);
  hero.setHeat(sim.heat, sim.overheated, sim.overdrive > 0, sim.time);
  if (playing && settings.thirdPerson && sim.overheated && !sim.walker) {
    steamWait -= dt;
    if (steamWait <= 0) {
      steamWait = 0.07;
      hero.muzzleWorld(steamAt);
      particles.burst({ x: steamAt.x, y: steamAt.y + 0.08, z: steamAt.z }, ['#f2f4f8', '#d6dae2'], 2, 1.1, 0.07, 0.55, -2.5);
    }
  }
  // Sliding: sparks spray off the floor behind him where his hip and boot scrape it (on the ground, not in water)
  if (playing && sim.player.slide > 0 && sim.player.grounded && !sim.player.inWater) {
    slideSparks += dt * SLIDE_SPARKS;
    const p = sim.player;
    const back = { x: -p.slideDir.x, z: -p.slideDir.z };
    for (; slideSparks >= 1; slideSparks--)
      particles.spray({ x: p.pos.x + back.x * 0.2 + (Math.random() - 0.5) * 0.3, y: p.pos.y + 0.04, z: p.pos.z + back.z * 0.2 + (Math.random() - 0.5) * 0.3 }, { x: back.x * 3 + (Math.random() - 0.5) * 2, y: 1.5 + Math.random() * 2.5, z: back.z * 3 + (Math.random() - 0.5) * 2 }, Math.random() < 0.7 ? '#ffb347' : '#fff3c4', 0.055, 0.3, 12);
  } else slideSparks = 0;
  {
    // Speed lines: running is none; a slide a few; a dash, a lunge, a long fall, the walker's boost, plenty
    const v = sim.player.vel; // (in the walker, the walker's)
    const fast = Math.hypot(v.x, v.z) * (sim.walker ? 1.25 : 1) + Math.max(0, -v.y - 9) * 0.7;
    speedLines.update(dt, fast, playing && !sim.cinema && !sim.finale && !sim.dying && settings.speedLines);
  }
  // FACE's last flash went back down the Ultra Gun's barrel: it smokes from FACE's end till Rivet fits the Viewport Gun
  const gunBroken =
    (chapter === 'mission3' && sim.boss?.mode === 'dead') ||
    (chapter === 'hauler' && save.done.includes('mission3') && !save.done.includes('depthworks') && !save.done.includes('mission4'));
  arm.setBroken(gunBroken);
  // ...and in third person, off his: a grey puff every so often, rising; a spark now and then
  if (gunBroken && settings.thirdPerson && playing && sim.dying === 0) {
    brokenSmoke -= dt;
    brokenSpark -= dt;
    if (brokenSmoke <= 0) {
      brokenSmoke = 0.14 + Math.random() * 0.14;
      const at = hero.muzzleWorld(muzzleAt);
      particles.burst({ x: at.x, y: at.y + 0.05, z: at.z }, ['#5a5a5e', '#7a7a80', '#9a9aa0'], 1, 0.25, 0.14, 1.6, -1.2);
    }
    if (brokenSpark <= 0) {
      brokenSpark = 1.2 + Math.random() * 2.2;
      particles.burst(hero.muzzleWorld(muzzleAt), ['#ffd060', '#ffffff', '#7fc8ff'], 5, 2.2, 0.04, 0.25, 6);
    }
  }
  const p = sim.player;
  arm.setBlade(hasBlade, sim.blade);
  arm.update(playing ? dt : 0, Math.hypot(p.vel.x, p.vel.z), p.grounded, p.vel.x * Math.cos(p.yaw) - p.vel.z * Math.sin(p.yaw), Math.hypot(p.vel.x, p.vel.z) < 0.3 && !fireHeldNow && !talking);
  // Blink while invulnerable after a hit, like the 2D game.
  const inStage = inStageNow();
  const blinkOn = sim.finale || (sim.invuln === 0 || beat(sim.time, 15) % 2 === 0);
  // Beaming out, the win's last moments: he goes up the beam, and home
  const outT = inStage && beamsOut(chapter) && !bout?.run ? beamOutAt(sim.winning) : null;
  const gone = outT !== null && !heroStays(outT);
  if (gone && !beamedOut) {
    setBeamedOut(true);
    hud.flashBeam();
    sound.play('zap', { volume: 0.5, rate: 1.2 });
    sound.play('whoosh', { volume: 0.6, rate: 1.3 });
  }
  const formed = (beamT === null || heroFormed(beamT)) && !gone;
  const onPage = !!sim.unfold && sim.unfold.mode !== 'open'; // (seen from the side, whichever view you're in)
  arm.shown = inStage && !settings.thirdPerson && !onPage && sim.dying === 0 && blinkOn && formed && !fit && !repair && !sim.cinema && !sim.finale && !sim.walker && !theEnd?.film;
  // Rivet's walker: drawn round you in third person, its cockpit round the view in first
  const inWalker = inStage && !!sim.walker && formed;
  walkerModel.update(playing ? dt : 0, sim.walker ? { pos: p.pos, yaw: p.yaw, pitch: p.pitch, speed: Math.hypot(p.vel.x, p.vel.z), grounded: p.grounded, vy: p.vel.y, state: sim.walker, firing: playing && fireHeldNow } : null, inWalker && ((settings.thirdPerson && boomDistance > BOOM.hideAt) || sim.cinema) && blinkOn);
  walkerModel.root.scale.setScalar(sim.sized);
  cockpit.update(playing ? dt : 0, sim.walker, inWalker && !settings.thirdPerson && !sim.cinema && !sim.finale && sim.dying === 0, Math.hypot(p.vel.x, p.vel.z), playing && fireHeldNow);
  if (outT !== null) beam.out(outT, sim.player.pos, performance.now() / 1000);
  else beam.update(inStage ? beamT : null, sim.player.pos, performance.now() / 1000);
  hero.update(playing || theEnd?.film ? dt : 0, {
    pos: p.pos,
    yaw: p.yaw,
    pitch: p.pitch,
    speed: fit || sim.grind ? 0 : Math.hypot(p.vel.x, p.vel.z), // (on a rail: stood still on it, riding)
    move: { x: p.vel.x, z: p.vel.z },
    grind: sim.grind ? { yaw: railHeading(sim.grind.rail, sim.grind.s) + (sim.grind.dir < 0 ? Math.PI : 0), crouch: (sim.grind.boost ?? 0) > 0 ? 1 : 0.3 } : undefined,
    grounded: p.grounded || !!fit || !!sim.grind, // (standing for Rivet, whatever the paused sim last said)
    vy: fit || sim.grind ? 0 : p.vel.y,
    sliding: p.slide > 0,
    chargeLevel: 0,
    charge: 0,
    downFor: sim.dying > 0 ? DEATH_TIME - sim.dying : repair && (repair.t === null || repair.t < REPAIR.up) ? 5 : 0, // (dark on the floor, till Rivet's done)
    shown: blinkOn,
    time: sim.time - (1 - blend.at) * STEP, // (in between steps, as he's drawn)
    kit: {
      tools: save.fitting.length ? new Set([...sim.tools].filter((t) => (!save.fitting.includes(t) || HELD_TOOLS.includes(t)))) : sim.tools, // (not on him till Rivet's fitted it)
      shell: sim.tools.has('aegisShell') ? sim.shell / sim.maxShell : 0,
      grip: sim.grip,
      lineTo: sim.line?.to ?? null,
      dash: sim.clipDash.t,
      blade: hasBlade ? sim.blade : null,
    },
  }, (inStage && !sim.walker && ((settings.thirdPerson && boomDistance > BOOM.hideAt) || !!fit || !!repair || sim.cinema || sim.finale || !!theEnd?.film || (onPage && (settings.thirdPerson || sideK < 0.85))) && formed) || !!theEnd?.film); // (and he's in the walker's cockpit, in it)
  // The sim aims along the camera's line in third person
  sim.rules = rulesNow();
  sim.thirdPerson = settings.thirdPerson && !onPage;
  hero.flatten(unfoldMeshes?.thick ?? 1);
  if (sim.unfold) unfoldMeshes?.sync(sim.unfold, sim.time, sim.culled);
  // What's coming up the street behind you: how far, and if it's stopped
  if (sim.collapse?.spec.shy && sim.collapse.on) {
    const c = sim.collapse, gap = Math.round(c.z - sim.player.pos.z);
    hud.setScore(c.z <= c.spec.end ? '' : c.held ? `STOPPED  ${gap} m` : gap > 14 || Math.floor(sim.time * 7) % 2 === 0 ? `BEHIND YOU  ${gap} m` : '');
  }
  sim.viewOrigin = settings.thirdPerson ? { x: camera.position.x, y: camera.position.y, z: camera.position.z } : null;
  particles.update(dt);
  debris.update(dt);
  for (const t of miniMeshes?.update(dt, camera.quaternion) ?? []) {
    // Something big of the town's hit the ground (or sunk out of sight): felt, more the nearer and bigger
    const d = Math.hypot(t.at.x - sim.player.pos.x, t.at.z - sim.player.pos.z);
    const k = Math.min(1, t.size / 6) * Math.max(0, 1 - d / 60);
    view.shake = Math.max(view.shake, 0.35 * k);
    if (k > 0.05) sound.play('land', { volume: 0.4 + 0.6 * k, rate: 0.45 + Math.random() * 0.1 });
  }
  impacts.update(dt);
  arcs.update(dt);
  if (walkerToys) {
    walkerToys.marks(playing && !dialogue.talking ? sim.rocketMarks : [], sim.time);
    const c = sim.carried;
    walkerToys.sync(
      playing && !dialogue.talking ? sim.grabTarget() : null,
      c ? { spec: c.spec, k: c.t / WALKER_GAME.grab.pull, from: c.from } : null,
      sim.carryPoint(),
      sim.muzzle(1),
      sim.thrown,
      sim.dropships,
      sim.time,
    );
  }
  drawn(dt, inStage, between);
  // The charge in third person: the same swirl, bigger, at his cannon's mouth, turned the way he aims
  const swirlOn = inStage && settings.thirdPerson && boomDistance > BOOM.hideAt && sim.dying === 0;
  if (swirlOn) {
    heroSwirl.root.position.copy(hero.muzzleWorld(heroMuzzle));
    heroSwirl.root.rotation.set(p.pitch, p.yaw, 0, 'YXZ');
  }
  heroSwirl.update(playing ? dt : 0, 0, 0, sim.time);
  setRumble(settings.vibration);
  {
    const showUltra = inStageNow() && chapter !== 'hub' && chapter !== 'hauler' && !sim.viewports && !sim.cinema && !sim.finale;
    const odLeft = sim.overdrive > 0 ? sim.overdrive / OVERDRIVE.time : null;
    feel.setUltra(showUltra, sim.ultra, odLeft);
    hud.setUltra(showUltra, sim.ultra, odLeft, ultraKey());
  }
  if (sim.overdrive > 0 && sim.lock) feel.setLock(sim.lock.pos);
  else feel.setLock(null);
  feel.update(dt, camera, settings.damageNumbers);
  if (playing && sim.finale && sim.boss!.fog && sim.boss!.t > 1.3 && sim.boss!.t < 4.4) {
    // FOG, going on the wind
    const c = bossCentre(sim.boss!);
    particles.burst({ x: c.x + (Math.random() - 0.5) * 7, y: c.y + (Math.random() - 0.4) * 8, z: c.z + (Math.random() - 0.5) * 4 }, ['#e8f4ee', '#ffe8c0', '#ffffff'], 4, 2.4, 0.16, 1.8, -1.2);
  }
  {
    const b = sim.boss, on = !!b && inStage, c = b ? bossCentre(b) : p.pos;
    finale.update(on ? b : null, b && sim.finale ? b.t : null, playing ? dt : 0, on ? bossRoots(b) : [], b?.mesh ? { x: b.mesh.home.x, y: b.mesh.slabY + 4, z: b.mesh.home.z } : b?.cull?.full?.stage === 'inside' ? { x: b.pos.x, y: sim.player.pos.y + 7, z: b.pos.z } : c, sim.player.pos, floorUnder(c.x, c.y, c.z) ?? sim.player.pos.y, finaleCue);
  }
  bossFilms();
  document.body.classList.toggle('film', sim.finale);
  document.body.classList.toggle('cinema', sim.cinema || sim.finale || !!repair);
  if (arenaMeshes && sim.arena) {
    const b = sim.boss;
    const walls = sim.cinema && b ? Math.min(1, Math.max(0, (b.t - VOID.cine.wallsFrom) / (VOID.cine.wallsTo - VOID.cine.wallsFrom))) : sim.arena.broken ? 1 : 0;
    arenaMeshes.sync(sim.time, playing ? dt : 0, walls);
  }
  updateLead(sim.time);
  storyMeshes.update({ time: sim.time, dt: playing ? dt : 0, player: sim.player.pos, watch: sim.watch, notesTaken: sim.notesTaken, faceHim: !!fit || !!repair, speaking: dialogue.speaking });
  haulerComing(dt);
  const walkerUse = input.useAvailable ? sim.walkerUse : null;
  const toyUse = input.useAvailable ? sim.illusionUse : null;
  hud.setUse(useKey(), toyUse ? { grab: 'PICK IT UP', drop: 'PUT IT THERE', tooBig: 'TOO BIG FROM HERE', pick: 'PICK IT UP', dash: 'THROW IT DOWN' }[toyUse] : walkerUse ? (walkerUse === 'grab' ? 'GRAB' : 'THROW') : input.useAvailable && sim.useTarget ? (sim.useTarget === 'wall' && trophiesToHang(save).length ? 'HANG IT UP' : USE_LABELS[sim.useTarget] ?? 'USE') : null);
  goalMesh?.update(sim.time);
  scenery?.update(sim.time, camera.position);
  followSun(camera.position);
  underwater(inWater(camera.position.x, camera.position.y, camera.position.z, sim.water), dt);

  // World first, then the arm on a cleared depth buffer so it never sinks into walls.
  if (warming > 0 && setWarming(warming - 1) === 0) post.warm(scene, camera, !settings.bloom && !settings.outlines && settings.colours === 'off');
  stills?.update();
  viewportMeshes?.renderViews(renderer, scene, camera, sim.viewports);
  drawFrame(
    () => {
      renderer.clear();
      camera.layers.set(0);
      renderer.render(scene, camera);
    },
    // (Only if there's an arm to see; and everything's where it was a moment ago)
    arm.shown ? () => {
      camera.layers.set(VIEW_LAYER);
      scene.matrixWorldAutoUpdate = false;
      renderer.render(scene, camera);
      scene.matrixWorldAutoUpdate = true;
    } : undefined,
  );
  theEnd?.shoot(renderer.domElement);

  stills?.rest();
  if (between) {
    Object.assign(here, real);
    sim.player.yaw += back.yaw;
    sim.player.pitch += back.pitch;
  }
}

requestAnimationFrame(frame);
