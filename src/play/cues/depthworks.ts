// The Depth Works: viewports, cubes and plates, the Sort, and DEPTH.
import { type SimEvent } from '../../game/sim';
import { VIEWPORT } from '../../game/viewport';
import { depthAct } from '../../game/depth';
import { DEPTHWORKS } from '../../story/script';
import type { Vec3 } from '../../game/collision';
import { rumble } from '../../gamepad';
import { arm, dialogue, hero, hud, input, particles, sound, view } from '../stage';
import { said, sim, viewportMeshes, works } from '../load';
import { gunMuzzle } from '../bench';
import type { Heard } from './heard';

/** The Depth Works' tricks: sent back, dropped, lit up, burnt (src/game/sorter.ts). */
function sorterCue(what: Extract<SimEvent, { type: 'sorter' }>['what'], at: Vec3, ear: Vec3): void {
  const near = { at, listener: ear, facing: sim.player.yaw };
  /** Said the first time only. */
  const first = (id: string) => {
    if (said.has(`sorter-${id}`) || !DEPTHWORKS[id]) return;
    said.add(`sorter-${id}`);
    dialogue.radio(DEPTHWORKS[id], true);
  };
  switch (what) {
    case 'returned':
      sound.play('deflect', { volume: 0.7, rate: 1.4, ...near });
      particles.burst(at, ['#ff5cc8', '#5cff9a', '#ffffff'], 14, 5, 0.06, 0.35, 0);
      first('returned');
      break;
    case 'tossed':
      sound.play('whoosh', { volume: 0.8, rate: 0.8, ...near });
      particles.burst(at, ['#ff5cc8', '#ffffff'], 14, 4, 0.06, 0.4, 0);
      break;
    case 'crashed':
      sound.play('punchBlock', { volume: 0.8, rate: 0.7, ...near });
      particles.burst(at, ['#c9cfd8', '#ffb040', '#ffffff'], 20, 6, 0.08, 0.5, 4);
      view.shake = Math.max(view.shake, 0.15);
      break;
    case 'eye':
      hud.say('SORTED', 1.4);
      sound.play('checkpoint', { volume: 0.8, rate: 0.8 });
      particles.burst(at, ['#5cff9a', '#ffffff'], 36, 6, 0.08, 0.8, 0);
      break;
    case 'guards':
      sound.play('checkpoint', { volume: 0.7 });
      first('cleared');
      break;
    case 'burnt':
      sound.play('zap', { volume: 0.7, rate: 0.5 });
      particles.burst(at, ['#fff6d0', '#ffb040'], 14, 4, 0.05, 0.4, 0);
      break;
    case 'focus':
      sound.play('whoosh', { volume: 0.35, rate: 0.4 });
      break;
    case 'gone':
      sound.play('glitch', { volume: 0.4, rate: 1.4 });
      break;
  }
}

/** Holes, and what goes through them. */
export function depthCues(ev: SimEvent, { ear }: Heard): boolean {
  switch (ev.type) {
    case 'viewportPlaced': {
      const c = VIEWPORT.colours[ev.id];
      // The shot: the arm kicks and flashes its colour, a bolt and a spiral to the panel, a ring opens there
      arm.fire(0, c);
      hero.fire();
      viewportMeshes?.shot(gunMuzzle(), ev.port.at, c, ev.port.n);
      particles.burst(ev.port.at, [c, '#ffffff'], 14, 3, 0.05, 0.35, 0);
      sound.play('zap', { volume: 0.45, rate: ev.id === 0 ? 1.5 : 1.2, at: ev.port.at, listener: ear, facing: sim.player.yaw });
      break;
    }
    case 'viewportFizzle':
      arm.fire(0, VIEWPORT.colours[ev.id]);
      hero.fire();
      if (ev.at) viewportMeshes?.shot(gunMuzzle(), ev.at, '#9aa0a8', null);
      if (ev.at) particles.burst(ev.at, ['#9aa0a8', '#ffffff'], 6, 2, 0.04, 0.25, 2);
      sound.play('deflect', { volume: 0.35, rate: 0.7 });
      break;
    case 'viewportThrough':
      sound.play('whoosh', { volume: Math.min(1, 0.4 + ev.speed / 30), rate: 1.3 });
      particles.burst(ev.at, [VIEWPORT.colours[1 - ev.from], '#ffffff'], 10, 3, 0.04, 0.3, 0);
      break;
    case 'viewportsCleared':
      sound.play('glitch', { volume: 0.6, rate: 1.4 });
      break;
    case 'cubeGrab':
      sound.play('select', { volume: 0.35, rate: 0.8 });
      break;
    case 'cubeDrop':
      sound.play('select', { volume: 0.3, rate: 0.6 });
      break;
    case 'cubeThrough':
      sound.play('whoosh', { volume: 0.45, rate: 1.6, at: ev.at, listener: ear, facing: sim.player.yaw });
      break;
    case 'cubeLand':
      sound.play('land', { volume: Math.min(0.8, ev.speed / 20), rate: 0.8, at: ev.at, listener: ear, facing: sim.player.yaw });
      break;
    case 'cubeLost':
    case 'cubeChute':
      sound.play('land', { volume: 0.5, rate: 0.7, at: ev.at, listener: ear, facing: sim.player.yaw, reach: 14 });
      break;
    case 'plateDown':
      sound.play('checkpoint', { volume: 0.5, rate: 1.3, at: ev.at, listener: ear });
      particles.burst({ ...ev.at, y: ev.at.y + 0.2 }, ['#7dffb0', '#ffffff'], 12, 2, 0.04, 0.4, -1);
      break;
    case 'plateUp':
      sound.play('select', { volume: 0.3, rate: 0.6, at: ev.at, listener: ear });
      break;
    case 'gateOpen':
      sound.play('door', { volume: 0.6 });
      break;
    case 'gateShut':
      sound.play('door', { volume: 0.5, rate: 0.8 });
      break;
    case 'depthShrug':
      sound.play('land', { volume: 0.8, rate: 0.6 });
      view.shake = Math.max(view.shake, 0.25);
      particles.burst(ev.at, ['#9adfff', '#ffffff', '#3a3f48'], 16, 4, 0.06, 0.5, 6);
      if (ev.slow) hud.say('TOO SLOW', 1.2);
      if (ev.slow || !said.has('depthShrug')) dialogue.radio(ev.slow ? DEPTHWORKS.slow : DEPTHWORKS.shrug, true);
      said.add('depthShrug');
      break;
    case 'fieldScrub':
      works?.scrub(ev.at);
      sound.play('glitch', { volume: 0.5, rate: 1.6 });
      particles.burst({ ...ev.at, y: ev.at.y + 1 }, ['#ff6a5a', '#ffffff'], 16, 3, 0.04, 0.4, 0);
      hud.note('SCRUBBED', 'the field wiped your viewports', 2, '#ff8a7a');
      break;
    case 'cubeScrubbed':
      works?.scrub(ev.at);
      sound.play('glitch', { volume: 0.55, rate: 1.1, at: ev.at, listener: ear });
      particles.burst(ev.at, ['#ff6a5a', '#ffe040', '#ffffff'], 20, 3, 0.05, 0.5, 0);
      particles.burst(ev.home, ['#ffa030', '#ffffff'], 12, 2, 0.05, 0.4, 0);
      break;
    case 'depthWindup':
      sound.synth('rumble', { volume: 0.6 });
      break;
    case 'depthRing':
      sound.play('whoosh', { volume: 0.8, rate: 0.5 });
      if (!said.has('depthRing')) {
        said.add('depthRing');
        dialogue.radio(DEPTHWORKS.ring, true);
      }
      break;
    case 'depthMarked':
      sound.play('glitch', { volume: 0.45, rate: 1.7, at: ev.at, listener: ear, facing: sim.player.yaw });
      if (!said.has('depthMarked')) {
        said.add('depthMarked');
        dialogue.radio(DEPTHWORKS.marked, true);
      }
      break;
    case 'depthColumn':
      particles.burst({ ...ev.at, y: ev.at.y + 0.3 }, ['#dff6ff', '#9adfff', '#ffffff'], 16, 6, 0.1, 0.4, 6);
      sound.play('zap', { volume: 0.6, rate: 0.6, at: ev.at, listener: ear, facing: sim.player.yaw });
      break;
    case 'depthOpened':
      sound.play('door', { volume: 0.8, rate: 0.7 });
      hud.say(sim.boss && depthAct(sim.boss) === 3 ? 'WIDE OPEN' : 'HATCH OPEN', 1.4);
      if (sim.boss && depthAct(sim.boss) === 3) {
        if (!said.has('depthWide')) dialogue.radio(DEPTHWORKS.wide, true);
        said.add('depthWide');
      } else if (!said.has('depthOpened')) {
        said.add('depthOpened');
        dialogue.radio(DEPTHWORKS.opened, true);
      }
      break;
    case 'depthShut':
      sound.play('door', { volume: 0.6, rate: 0.9 });
      break;
    case 'depthFlush':
      hud.say('Z-FIGHT', 1.6);
      view.shake = Math.max(view.shake, 0.25);
      if (!said.has('depthFlush')) {
        said.add('depthFlush');
        dialogue.radio(DEPTHWORKS.flush, true);
      }
      break;
    case 'depthHit':
      particles.burst(ev.at, ['#ffc040', '#ffffff', '#9adfff'], 30, 7, 0.12, 0.7, 2);
      sound.play('weakHit');
      sound.play('explode', { volume: 0.6, rate: 1.2 });
      view.shake = Math.max(view.shake, 0.5);
      rumble(input.padDevice, 300, 0.8, 0.5);
      if (ev.left > 0 && !said.has(`depthHit${ev.left}`)) {
        said.add(`depthHit${ev.left}`);
        dialogue.radio(ev.left === 4 ? DEPTHWORKS.actTwo : ev.left === 2 ? DEPTHWORKS.actThree : ev.left === 1 ? DEPTHWORKS.last : ev.left === 3 ? DEPTHWORKS.half : DEPTHWORKS.hit, true);
      }
      break;
    case 'depthLight':
      if (ev.what === 'aim') {
        sound.play('chargeShot', { volume: 0.6, rate: 0.6, at: ev.at, listener: ear });
        if (!said.has('depthLight')) dialogue.radio(DEPTHWORKS.lit, true);
        said.add('depthLight');
      } else if (ev.what === 'lit') {
        sound.play('zap', { volume: 0.9, rate: 0.5, at: ev.at, listener: ear });
        sound.synth('rumble', { volume: 0.7 });
        view.shake = Math.max(view.shake, 0.2);
      } else {
        sound.play('glitch', { volume: 0.9, rate: 0.6 });
        particles.burst(ev.at, ['#ffb040', '#ffffff', '#ff7a2a'], 40, 9, 0.12, 0.8, 2);
      }
      break;
    case 'depthDived':
      hud.say('DIRECT HIT', 1.4);
      sound.synth('clang', { volume: 0.9 });
      particles.burst(ev.at, ['#ffc040', '#ffffff', '#ff7a2a'], 50, 12, 0.14, 0.9, 6);
      view.shake = Math.max(view.shake, 0.8);
      break;
    case 'sorter': sorterCue(ev.what, ev.at, ear); break;
    case 'depthPlate':
      // The cinematic: a plate up out of the floor into its place
      sound.play('door', { volume: 0.55, rate: 0.6 + ev.i * 0.08, at: ev.at, listener: ear });
      particles.burst(ev.at, ['#9adfff', '#ffffff'], 8, 3, 0.05, 0.35, 0);
      view.shake = Math.max(view.shake, 0.08);
      break;
    case 'depthLid':
      sound.play('punchBlock', { volume: 0.8, rate: 0.6, at: ev.at, listener: ear });
      sound.synth('clang', { volume: 0.6 });
      view.shake = Math.max(view.shake, 0.2);
      break;
    case 'depthEye':
      sound.play('chargeShot', { volume: 0.5, rate: 0.7 });
      particles.burst(ev.at, ['#dff6ff', '#ffffff'], 14, 3, 0.06, 0.4, 0);
      break;
    case 'depthSorted':
      sound.play('glitch', { volume: 0.5, rate: 1.7, at: ev.at, listener: ear });
      break;
    case 'depthBurst':
      // Broken: its armour bursts off the top
      particles.burst(ev.at, ['#ffc040', '#ffffff', '#9adfff'], 40, 8, 0.14, 1.2, 1);
      sound.play('explode', { volume: 0.8, rate: 0.9 });
      view.shake = Math.max(view.shake, 0.6);
      rumble(input.padDevice, 400, 0.7, 0.6);
      break;
    case 'depthShed':
      // ...and a plate thrown off, top first, down the scale
      particles.burst(ev.at, ['#9adfff', '#ffffff', '#5a6470'], 14, 5, 0.08, 0.6, 1);
      sound.play('punchBlock', { volume: 0.7, rate: 1.3 - ev.i * 0.08, at: ev.at, listener: ear });
      view.shake = Math.max(view.shake, 0.2);
      break;
    case 'depthDown':
      // The last of it down: one great crash, a ring of dust across the floor
      for (let i = 0; i < 3; i++) particles.burst({ ...ev.at, y: ev.at.y + 0.5 }, ['#ffffff', '#9adfff', '#8a929c'], 30, 4 + i * 4, 0.16, 1.6, 0);
      sound.play('explode');
      sound.play('crumble', { volume: 0.8, rate: 0.7 });
      view.shake = Math.max(view.shake, 0.8);
      rumble(input.padDevice, 700, 1, 0.8);
      break;
    case 'depthClang':
      sound.play(ev.slow ? 'land' : 'punchBlock', { volume: 0.7, at: ev.at, listener: ear, facing: sim.player.yaw });
      if (!ev.slow) particles.burst(ev.at, ['#ffffff', '#c9cfd8'], 8, 4, 0.05, 0.25, 4);
      if (!said.has('depthClang')) {
        said.add('depthClang');
        dialogue.radio(DEPTHWORKS.clang, true);
      }
      break;
    default: return false;
  }
  return true;
}
