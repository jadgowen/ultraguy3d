// Which way's up, and whether it's there: NORMAL's fortress and the world's edge, weights and tilting floors, the page folding
// open, and CLIP.
import { type SimEvent } from '../../game/sim';
import { locksLeft } from '../../game/normal';
import { MAGENTA as CLIP_MAGENTA, MINT as CLIP_MINT } from '../../render/clip';
import { DEPTHWORKS, MISSION6, MISSION7, MISSION8, PROLOGUE } from '../../story/script';
import { TOOLS } from '../../game/tools';
import type { Vec3 } from '../../game/collision';
import { rumble } from '../../gamepad';
import { CLIP_DASH_FOV, WEAK_HIT_STOP, airBursts, dialogue, hud, input, particles, sound, speedLines, view } from '../stage';
import { bossTheme, chapter, clipMesh, normalMesh, said, setShoveRing, shoveRing, sim } from '../load';
import { toolHow } from '../bench';
import type { Heard } from './heard';

/** The Clip Dash's rings, upright across his path where he left: no jet. */
const CLIP_DASH_BURST = { reach: 1.9, jet: false };

/** The shot for `t` from a list of shots by start time, crossfading into each over its first 0.7 s. */
/** The Prologue: the page folds, and the street comes up (src/game/unfold.ts). */
function unfoldCue(ev: Extract<SimEvent, { type: 'unfold' }>, ear: Vec3): void {
  const from = { at: ev.at, listener: ear, facing: sim.player.yaw, reach: 60 }, paper = ['#f4ecdc', '#e8d8c0', '#6aa8e8', '#a85a48'];
  switch (ev.what) {
    case 'fold':
      sound.music(null);
      sound.play('glitch', { volume: 0.6, rate: 0.6 });
      sound.synth('rumble', { volume: 0.9 });
      sound.play('whoosh', { volume: 0.9, rate: 0.35 });
      view.shake = Math.max(view.shake, 0.4);
      rumble(input.padDevice, 900, 0.5, 0.7);
      dialogue.radio(PROLOGUE.fold, true);
      break;
    case 'open':
      sound.music('prologue');
      hud.say('THE UNFOLDING', 2.6);
      sound.play('ready', { volume: 0.7, rate: 0.8 });
      break;
    case 'section':
      sound.play('door', { volume: 0.7, rate: 0.55, ...from });
      sound.play('whoosh', { volume: 0.7, rate: 0.7, ...from });
      sound.play('land', { volume: 0.8, rate: 0.6, ...from });
      view.shake = Math.max(view.shake, 0.14);
      for (const x of [-6, 0, 6]) particles.burst({ x, y: 0.4, z: ev.at.z }, paper, 14, 5, 0.14, 0.9, 5);
      break;
    case 'timber':
      sound.play('crumble', { volume: 1, rate: 0.6 });
      sound.play('whoosh', { volume: 1, rate: 0.4 });
      dialogue.radio(PROLOGUE.timber, true);
      break;
    case 'down':
      sound.play('explode', { volume: 1, rate: 0.5 });
      sound.play('land', { volume: 1, rate: 0.5 });
      view.shake = Math.max(view.shake, 0.55);
      rumble(input.padDevice, 350, 0.9, 0.6);
      for (const x of [-6, -3, 0, 3, 6]) for (const z of [-28, -34, -40]) particles.burst({ x, y: 0.2, z }, ['#e8d8c0', '#c8b494', '#ffffff'], 9, 5, 0.2, 1.1, 2);
      break;
    case 'plate': sound.play('select', { volume: 0.7, rate: 0.6 }); sound.play('door', { volume: 0.7, rate: 0.5 }); break;
    case 'shutter': sound.play('ready', { volume: 0.8, rate: 1.1 }); sound.play('door', { volume: 1, rate: 0.9 }); hud.note("IT'S UP", 'go!', 1.4, '#5aff8a'); break;
  }
}

/** What NORMAL's doing: heard, seen, and Rivet on it the first time. */
/** What CLIP does (src/game/clip.ts): how it looks, sounds and feels, and what's said about it the first time. */
function clipCue(ev: Extract<SimEvent, { type: 'clip' }>, ear: Vec3): void {
  const at = ev.at, here = { at, listener: ear }, say = (key: string) => {
    if (chapter !== 'mission7' || said.has(key)) return;
    said.add(key);
    dialogue.radio(MISSION7[key], true);
  };
  const jolt = (k: number, ms = 300) => { view.shake = Math.max(view.shake, k); rumble(input.padDevice, ms, k, Math.min(1, k * 1.4)); };
  const G = [CLIP_MINT, CLIP_MAGENTA, '#ffffff'], act = sim.boss?.clip?.act ?? 0;
  switch (ev.what) {
    case 'split':
      sound.play('glitch', { volume: 1, rate: 0.7, ...here });
      sound.play('select', { volume: 0.6, rate: 0.5 });
      particles.burst(at, G, 40, 9, 0.09, 0.6, 0);
      jolt(0.2);
      break;
    case 'merge':
      sound.play('explode', { volume: 0.7, rate: 0.9 });
      particles.burst(at, G, 50, 10, 0.12, 0.7, 0);
      jolt(0.35);
      break;
    case 'sheet':
      sound.synth('bash', { volume: 1, ...here });
      sound.play('glitch', { volume: 1, rate: 0.4 });
      for (let i = -3; i <= 3; i++) particles.burst({ x: at.x + i * 3, y: at.y - 1.3, z: at.z }, G, 10, 6, 0.09, 0.6, 0);
      jolt(0.5, 400);
      sound.music(bossTheme());
      break;
    case 'round':
      sound.play('whoosh', { volume: 0.9, rate: 0.6 });
      sound.play('glitch', { volume: 0.7, rate: 0.8 });
      break;
    case 'copies': say('copies'); break;
    case 'deleted':
      particles.burst(at, [CLIP_MAGENTA, '#ffffff'], 30, 8, 0.09, 0.5, 0);
      sound.play('glitch', { volume: 0.9, rate: 1.5, ...here });
      sound.synth('pop', { volume: 0.7, ...here });
      hud.say('DELETED', 0.8);
      break;
    case 'caught':
      // The world goes over it: it's here
      particles.burst(at, G, 60, 12, 0.12, 0.7, 0);
      sound.synth('clang', { volume: 1, ...here });
      sound.play('weakHit', { volume: 1 });
      sound.play('glitch', { volume: 1, rate: 0.5, ...here });
      view.hitStop = WEAK_HIT_STOP;
      jolt(0.45);
      hud.say('DRAWN', 1.2);
      say('caught1');
      break;
    case 'wiped':
      sound.play('explode', { volume: 0.9, rate: 0.5 });
      sound.play('glitch', { volume: 1, rate: 0.35 });
      jolt(0.8, 500);
      hud.say('WIPED', 1.4);
      say('wiped');
      break;
    case 'heave':
      sound.synth('whistle', { volume: 0.6, ...here });
      sound.play('glitch', { volume: 0.6, rate: 0.6, ...here });
      say('heave');
      break;
    case 'heaved': sound.play('whoosh', { volume: 1, rate: 0.5 }); sound.synth('rumble', { volume: 0.8 }); jolt(0.3); break;
    case 'fumble':
      particles.burst(at, G, 24, 8, 0.09, 0.5, 0);
      sound.play('deflect', { volume: 0.9, ...here });
      hud.say('IT SLIPPED', 1);
      break;
    case 'flicker': break; // (clipFlicker)
    case 'streak':
      sound.play('whoosh', { volume: 0.9, rate: 0.8, ...here });
      sound.play('glitch', { volume: 0.6, rate: 1.6, ...here });
      say('streak');
      break;
    case 'echo':
      sound.play('glitch', { volume: 0.8, rate: 0.5 });
      sound.play('whoosh', { volume: 0.5, rate: 0.5 });
      say('echo');
      break;
    case 'pop':
      particles.burst({ ...at, y: at.y + 0.6 }, [CLIP_MINT, '#ff3050'], 8, 4, 0.07, 0.35, 0);
      sound.play('zap', { volume: 0.35, rate: 1.6, ...here });
      break;
    case 'tear':
      sound.synth('horn', { volume: 0.9 });
      sound.play('glitch', { volume: 1, rate: 0.35 });
      jolt(0.4, 900);
      say('half');
      break;
    case 'shut': sound.synth('bash', { volume: 1 }); jolt(0.6, 500); break;
    case 'gift':
      // A piece of it comes off in his hand
      particles.burst(at, G, 90, 15, 0.13, 0.9, 0);
      airBursts.start(at, { colour: CLIP_MINT, reach: 9, jet: false });
      airBursts.start(at, { colour: CLIP_MAGENTA, reach: 6, jet: false });
      sound.play('explode', { volume: 1, rate: 0.8 });
      sound.play('weakHit', { volume: 1 });
      sound.play('glitch', { volume: 1, rate: 1.4 });
      view.hitStop = WEAK_HIT_STOP * 2;
      jolt(0.9, 600);
      hud.say('CLIP DASH', 2.4);
      hud.note(TOOLS.clipDash.blurb.toUpperCase(), toolHow('clipDash'), 8, TOOLS.clipDash.colour);
      say('gift');
      break;
    case 'free': break;
    case 'cage':
      sound.play('door', { volume: 0.9, rate: 1.4, ...here });
      sound.play('glitch', { volume: 0.7, rate: 0.9, ...here });
      particles.burst(at, G, 26, 6, 0.08, 0.5, 0);
      say('cage');
      break;
    case 'wall': sound.play('whoosh', { volume: 1, rate: 0.45, ...here }); sound.synth('rumble', { volume: 0.4, ...here }); break;
    case 'wallHit': sound.synth('bash', { volume: 1 }); particles.burst(at, G, 26, 8, 0.09, 0.5, 0); jolt(0.5); say('wallHit'); break;
    case 'wallThrough':
      particles.burst(at, [CLIP_MINT, '#ffffff'], 30, 9, 0.08, 0.5, 0);
      sound.synth('pop', { volume: 0.8 });
      hud.say('THROUGH', 0.8);
      break;
    case 'unlock':
      sound.synth('clang', { volume: 1, ...here });
      sound.play('door', { volume: 0.8, rate: 1.8, ...here });
      particles.burst(at, G, 40, 9, 0.1, 0.6, 0);
      hud.say('ITS CAGE IS OPEN', 1.6);
      say('unlock');
      break;
    case 'breach':
      clipMesh.broken();
      particles.burst(at, G, 80, 14, 0.13, 0.8, 0);
      sound.play('explode', { volume: 1, rate: act === 4 ? 0.5 : 0.8, ...here });
      sound.play('weakHit', { volume: 1 });
      sound.synth('clang', { volume: 1, ...here });
      view.hitStop = WEAK_HIT_STOP * (act === 4 ? 3 : 1.5);
      jolt(act === 4 ? 1 : 0.6, 500);
      if (act < 4) hud.say('GOT YOU', 1.2);
      break;
    case 'run': say('run'); sound.play('crumble', { volume: 1, rate: 0.5 }); jolt(0.5, 900); break;
    case 'paste':
      particles.burst({ ...at, y: at.y + 0.3 }, G, 40, 9, 0.12, 0.6, 0);
      sound.play('land', { volume: 1, rate: 0.7, ...here });
      sound.play('glitch', { volume: 0.7, rate: 1.1, ...here });
      break;
    case 'corner': hud.say('NOWHERE LEFT', 1.6); say('corner'); sound.synth('horn', { volume: 0.6, ...here }); break;
  }
}

function normalCue(ev: Extract<SimEvent, { type: 'normal' }>, ear: Vec3): void {
  const at = ev.at, here = { at, listener: ear }, say = (key: string) => {
    if (chapter !== 'mission6' || said.has(key)) return;
    said.add(key);
    dialogue.radio(MISSION6[key], true);
  };
  const jolt = (k: number, ms = 300) => { view.shake = Math.max(view.shake, k); rumble(input.padDevice, ms, k, Math.min(1, k * 1.4)); };
  const V = ['#b080ff', '#ffffff', '#ffe060'];
  switch (ev.what) {
    case 'volley':
      particles.burst(at, V, 14, 6, 0.07, 0.35, 0);
      sound.play('zap', { volume: 0.8, rate: 1.3, ...here });
      normalMesh.fire();
      break;
    case 'slam': case 'land':
      particles.burst({ ...at, y: at.y + 0.2 }, ['#b080ff', '#ffffff', '#ff8a3a'], 40, 10, 0.11, 0.6, 6);
      sound.synth('bash', { volume: 1, ...here });
      sound.play('punch', { volume: 1, rate: 0.5, ...here });
      normalMesh.landed();
      jolt(0.5, 350);
      say('slam');
      break;
    case 'cinePoint': case 'point':
      sound.synth('horn', { volume: 0.7, ...here });
      sound.play('select', { volume: 0.7, rate: 0.5 });
      if (ev.what === 'point') hud.say('THAT WAY IS DOWN', 1.2);
      break;
    case 'crushed':
      particles.burst(at, V, 60, 13, 0.13, 0.7, 6);
      particles.burst(at, ['#4a4660', '#8a859c'], 30, 9, 0.18, 0.9, 12);
      sound.synth('clang', { volume: 1, ...here });
      sound.play('weakHit', { volume: 1 });
      sound.play('crumble', { volume: 0.8, rate: 0.6, ...here });
      view.hitStop = WEAK_HIT_STOP * 1.5;
      normalMesh.thrown();
      jolt(0.7, 450);
      hud.say('FLATTENED', 1.4);
      say('crushed');
      break;
    case 'up':
      sound.play('land', { volume: 1, rate: 0.6, ...here });
      particles.burst({ ...at, y: at.y + 0.3 }, V, 20, 6, 0.08, 0.4, 6);
      break;
    case 'act2':
      normalMesh.flare();
      sound.synth('rumble', { volume: 1, ...here });
      jolt(0.35);
      say('act2');
      break;
    case 'boots':
      normalMesh.flare();
      particles.burst(at, V, 50, 11, 0.1, 0.7, 0);
      sound.synth('rumble', { volume: 1, ...here });
      sound.play('door', { volume: 1, rate: 0.4 });
      jolt(0.45, 600);
      say('half');
      break;
    case 'gone': particles.burst(at, ['#4a4660', '#8a859c', '#b080ff'], 24, 7, 0.16, 0.7, 6); sound.synth('pop', { volume: 0.6, ...here }); break;
    case 'band': sound.synth('whistle', { volume: 0.8, ...here }); say('pulled'); break;
    case 'pull': sound.play('whoosh', { volume: 1, rate: 0.6 }); jolt(0.15); break;
    case 'lockHit': particles.burst(at, ['#ffd050', '#ffffff'], 8, 5, 0.06, 0.3, 6); sound.play('hit', { volume: 0.6, rate: 1.2, ...here }); break;
    case 'lockShut': sound.play('deflect', { volume: 0.5, ...here }); say('lockShut'); break;
    case 'lock': {
      const left = sim.boss ? locksLeft(sim.boss) : 0;
      particles.burst(at, ['#ffd050', '#ffffff', '#c89a40'], 40, 9, 0.11, 0.7, 8);
      sound.synth('clang', { volume: 1, ...here });
      sound.play('weakHit', { volume: 1 });
      view.hitStop = WEAK_HIT_STOP;
      normalMesh.thrown();
      jolt(0.5);
      hud.say(left ? `${left} LOCK${left > 1 ? 'S' : ''} LEFT` : 'LOOK OUT BELOW', 1.6);
      say('lock');
      if (left === 1) say('plumb');
      break;
    }
    case 'crash':
      particles.burst(at, ['#b080ff', '#ffffff', '#c89a40', '#4a4660'], 120, 20, 0.2, 1.1, 4);
      sound.play('explode', { volume: 1, rate: 0.6 });
      sound.play('crumble', { volume: 1, rate: 0.5 });
      sound.synth('rumble', { volume: 1 });
      view.hitStop = WEAK_HIT_STOP * 2;
      jolt(1, 900);
      say('crash');
      break;
    case 'lunge': sound.synth('horn', { volume: 0.8, ...here }); say('lunge'); break;
    case 'rock': particles.burst(at, ['#7a6aa8', '#ffffff'], 26, 8, 0.14, 0.5, 4); sound.play('crumble', { volume: 0.9, rate: 1.2, ...here }); jolt(0.4); break;
    case 'ground': sound.play('whoosh', { volume: 1, rate: 0.5 }); particles.burst(at, ['#ffffff', '#d8c8ff'], 40, 9, 0.1, 0.8, 0); break;
    case 'jolt': break;
  }
}

/** NORMAL's weights: a clamp about to go, let go, landing, through glass, on you; their plates, their gates. */
function weightCue(ev: Extract<SimEvent, { type: 'weight' }>, ear: Vec3): void {
  const at = ev.at, here = { at, listener: ear }, far = Math.hypot(at.x - ear.x, at.y - ear.y, at.z - ear.z);
  const near = Math.max(0, 1 - far / 34);
  switch (ev.what) {
    case 'warn': sound.synth('whistle', { volume: 0.5, ...here }); break;
    case 'let': sound.play('door', { volume: 0.7, rate: 1.6, ...here }); break;
    case 'thud': {
      const k = Math.min(1, (ev.speed ?? 10) / 24);
      sound.synth('bash', { volume: k, ...here });
      sound.play('land', { volume: k, rate: 0.45, ...here });
      particles.burst({ ...at, y: at.y + 0.1 }, ['#a89ac8', '#d8d0e8', '#6d6880'], Math.round(10 + k * 24), 4 + k * 7, 0.12, 0.6, 3);
      view.shake = Math.max(view.shake, 0.55 * k * near);
      if (near > 0.3) rumble(input.padDevice, 200, 0.6 * k * near, 0.5 * k);
      break;
    }
    case 'smash': {
      sound.play('crumble', { volume: 0.7, rate: 1.7, ...here });
      sound.synth('clang', { volume: 0.7, ...here });
      sound.play('zap', { volume: 0.35, rate: 2, ...here });
      view.shake = Math.max(view.shake, 0.4 * near);
      for (const b of ev.boxes ?? []) for (let i = 0; i < 7; i++) particles.burst({ x: b.min.x + Math.random() * (b.max.x - b.min.x), y: b.max.y, z: b.min.z + Math.random() * (b.max.z - b.min.z) }, ['#d8f4ff', '#ffffff', '#a0d0ff', '#c8b0ff'], 9, 5, 0.1, 0.9, 12);
      break;
    }
    case 'hit': break;
    case 'plate': sound.play('checkpoint', { volume: 0.7, rate: 0.8 }); particles.burst(at, ['#ffd050', '#ffffff'], 20, 6, 0.09, 0.5, 2); break;
    case 'gate': sound.play('door', { volume: 1, rate: 0.7, ...here }); hud.say('THE WAY IS OPEN', 1.5); particles.burst(at, ['#ffd050', '#ffffff', '#b080ff'], 40, 6, 0.12, 0.8, 2); break;
  }
}

/** Rooms that turn, and rooms that go. */
export function turningCues(ev: SimEvent, { ear }: Heard): boolean {
  switch (ev.type) {
    case 'turnStart':
      if (ev.pad) {
        // A gravity pad: a quick lurch, the room tipping round you
        sound.play('door', { volume: 0.45, rate: 1.5 });
        sound.play('jump', { volume: 0.5, rate: 0.7 });
        rumble(input.padDevice, 250, 0.2, 0.35);
        view.shake = Math.max(view.shake, 0.06);
        break;
      }
      // The whole room grinds round: a long rumble and a shake
      sound.play('crumble', { volume: 0.8, rate: 0.6 });
      sound.play('door', { volume: 0.6, rate: 0.5 });
      rumble(input.padDevice, 900, 0.3, 0.5);
      view.shake = Math.max(view.shake, 0.2);
      break;
    case 'turnEnd':
      if (ev.pad) {
        sound.play('land', { volume: 0.5, rate: 0.9 });
        break;
      }
      sound.play('land', { volume: 0.8, rate: 0.6 });
      view.shake = Math.max(view.shake, 0.3);
      break;
    case 'spikeMarked': particles.burst({ ...ev.at, y: ev.at.y + 0.1 }, ['#ff3b5a', '#ffffff'], 6, 2, 0.05, 0.3, 0); break;
    case 'spikes':
      particles.burst({ ...ev.at, y: ev.at.y + 0.3 }, ['#d8c8ff', '#ffffff', '#b080ff'], 16, 6, 0.08, 0.4, 8);
      sound.play('punchBlock', { volume: 0.8, rate: 1.3, at: ev.at, listener: ear });
      break;
    case 'normal': normalCue(ev, ear); break;
    case 'weight': weightCue(ev, ear); break;
    case 'tipping':
      if (ev.now) { sound.synth('rumble', { volume: 1 }); view.shake = Math.max(view.shake, 0.4); }
      else { sound.play('door', { volume: 1, rate: 0.6 }); sound.synth('horn', { volume: 0.4 }); hud.say('THAT END IS DOWN', 1.6); view.shake = Math.max(view.shake, 0.2); }
      if (!ev.now && chapter === 'mission6' && !said.has('tipping')) { said.add('tipping'); dialogue.radio(MISSION6.tipping, true); }
      break;
    case 'bootsGot':
      particles.burst({ ...ev.at, y: ev.at.y + 1 }, ['#ffe060', '#ffffff', '#b080ff'], 36, 7, 0.09, 0.6, 0);
      sound.play('checkpoint', { volume: 0.9 });
      hud.say('GRAVITY BOOTS', 2);
      if (chapter === 'mission6' && !said.has('boots')) {
        said.add('boots');
        dialogue.radio(MISSION6.boots, true);
      }
      break;
    case 'mineBoom': {
      particles.burst(ev.at, ['#ffffff', '#ffd23f', '#ff5a3c', '#2a2a30'], 30, 8, 0.12, 0.6, 4);
      sound.play('explode', { volume: 0.8, at: ev.at, listener: ear });
      const c = sim.chest();
      if (Math.hypot(c.x - ev.at.x, c.y - ev.at.y, c.z - ev.at.z) < 8) view.shake = Math.max(view.shake, 0.3);
      break;
    }
    case 'grip':
      sound.play('punchBlock', { volume: 0.3, rate: ev.how === 'hang' ? 1.6 : 1.3 });
      break;
    case 'clipDash': {
      // He blinks forward: a ring of CLIP's mint and one of its magenta burst out upright where he left, across
      // his path, a glitch and a crack under the whoosh, the view jolted and widened, the speed lines thrown
      // out, a hard rumble (and his afterimages strung out behind him: the kit)
      const at = { ...ev.at, y: ev.at.y + 0.9 };
      const facing = Math.atan2(sim.player.dashVel.x, sim.player.dashVel.z);
      airBursts.start(at, { ...CLIP_DASH_BURST, colour: '#40ffd0', facing });
      airBursts.start(at, { ...CLIP_DASH_BURST, colour: '#ff40c0', reach: CLIP_DASH_BURST.reach * 0.65, facing });
      particles.burst(at, ['#40ffd0', '#ff40c0', '#ffffff'], 26, 6, 0.06, 0.3, 0);
      sound.play('glitch', { volume: 0.6, rate: 1.4 });
      sound.play('whoosh', { volume: 0.55, rate: 1.3 });
      sound.play('whoosh', { volume: 0.45, rate: 0.65 });
      sound.play('zap', { volume: 0.3, rate: 0.9 });
      view.shake = Math.max(view.shake, 0.07);
      view.dashKick = CLIP_DASH_FOV;
      speedLines.burst(1);
      rumble(input.padDevice, 150, 0.45, 0.6);
      break;
    }
    case 'unfold': unfoldCue(ev, ear); break;
    case 'collapseStart':
      sound.play('crumble', { volume: 0.9, rate: 0.5 });
      sound.play('glitch', { volume: 0.7, rate: 0.6 });
      view.shake = Math.max(view.shake, 0.35);
      hud.say('RUN!', 1.6);
      break;
    case 'caught':
      sound.play('glitch', { volume: 0.9, rate: 0.5 });
      hud.say('CUT AWAY', 1.6);
      if ((chapter === 'mission7' || chapter === 'mission8' || chapter === 'depthworks') && !said.has('caught')) {
        said.add('caught');
        dialogue.radio((chapter === 'depthworks' ? DEPTHWORKS : chapter === 'mission7' ? MISSION7 : MISSION8).caught, true);
      }
      break;
    case 'clipWall':
      clipMesh.cameo({ x: ev.at.x + 1.5, y: ev.at.y < 1.5 ? ev.at.y - 0.95 : ev.at.y, z: ev.at.z + 0.6 }, sim.time);
      particles.burst({ x: ev.at.x, y: ev.at.y + 2, z: ev.at.z }, ['#40ffd0', '#ff40c0', '#ffffff'], 40, 7, 0.1, 0.7, 0);
      sound.play('glitch', { volume: 1, at: ev.at, listener: ear });
      view.shake = Math.max(view.shake, 0.2);
      break;
    case 'clip': clipCue(ev, ear); break;
    case 'sheet':
      if (ev.what === 'end') {
        sound.synth('clang', { volume: 0.6, at: ev.at, listener: ear });
        particles.burst(ev.at, [CLIP_MINT, '#ffffff'], 24, 7, 0.08, 0.5, 0);
      } else {
        setShoveRing(Math.min(1, shoveRing + 0.06));
        sound.play('select', { volume: 0.35, rate: 0.8 + shoveRing * 0.9, at: ev.at, listener: ear });
        particles.burst(ev.at, [CLIP_MINT, '#ffffff'], 4, 5, 0.06, 0.25, 0);
      }
      break;
    case 'clipFlicker':
      sound.play('glitch', { volume: ev.out ? 0.6 : 0.4, rate: ev.out ? 1.2 : 0.9, at: ev.at, listener: ear });
      if (!ev.out) particles.burst(ev.at, ['#40ffd0', '#ff40c0'], 12, 4, 0.06, 0.3, 0);
      break;
    default: return false;
  }
  return true;
}
