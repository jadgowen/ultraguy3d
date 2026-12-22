// OUT OF PROPORTION: a town you could step over, what falls on it, and SCALE.
import * as THREE from 'three';
import { type SimEvent } from '../../game/sim';
import { AXIS_COLOUR } from '../../render/proportion';
import { EXPRESS, stretchHandle } from '../../game/proportion';
import { WALKER as WALKER_SPEC } from '../../game/walker';
import { WALKER } from '../../story/script';
import { rumble } from '../../gamepad';
import { WEAK_HIT_STOP, airBursts, arcs, dialogue, hud, impacts, input, particles, sound, view, walkerModel } from '../stage';
import { enemyMeshes, miniMeshes, proportion, said, scaleMesh, sim } from '../load';
import type { Heard } from './heard';

/** What the town's handles, the express, the hammers and SCALE's own moves sound, look and feel like. */
function proportionCue(ev: SimEvent, ear: THREE.Vector3): void {
  const once = (id: string, lines = WALKER[id]) => { if (lines && !said.has(`prop-${id}`)) { said.add(`prop-${id}`); dialogue.radio(lines, true); } };
  const near = (at: { x: number; z: number }, reach: number) => Math.max(0, 1 - Math.hypot(sim.player.pos.x - at.x, sim.player.pos.z - at.z) / reach);
  if (ev.type === 'stretch') {
    const colour = AXIS_COLOUR[ev.axis];
    switch (ev.what) {
      case 'hit': sound.play('hit', { volume: 0.6, rate: 1.3 }); particles.burst(ev.at, ['#ffffff', colour], 5, 4, 0.06, 0.25, 2); proportion?.bump(sim.stretches.find((q) => stretchHandle(q).x === ev.at.x && stretchHandle(q).z === ev.at.z)?.spec.id ?? ''); break;
      case 'out':
        particles.burst(ev.at, ['#ffffff', colour, colour], 26, 9, 0.12, 0.6, 3);
        sound.play('whoosh', { volume: 1, rate: ev.kind === 'ram' ? 1.2 : 0.6 });
        sound.synth(ev.kind === 'ram' ? 'clang' : 'rumble', { volume: 0.7 });
        view.shake = Math.max(view.shake, 0.3);
        once(ev.kind);
        break;
      case 'pulled':
        sound.synth('rumble', { volume: 1 });
        sound.play('whoosh', { volume: 1, rate: 0.4 });
        view.shake = Math.max(view.shake, 0.6);
        rumble(input.padDevice, 500, 0.8, 0.5);
        once('gate');
        break;
      case 'squash':
        particles.burst(ev.at, ['#ffffff', colour, colour, '#c8302a'], 40, 12, 0.14, 0.9, 5);
        sound.play('weakHit');
        view.hitStop = Math.max(view.hitStop, 0.09);
        once('squash');
        break;
      case 'jam': particles.burst(ev.at, ['#ffffff', colour, '#ffd23f'], 30, 9, 0.12, 0.7, 5); sound.synth('clang', { volume: 0.9 }); sound.play('explode', { volume: 0.5, rate: 1.4, at: ev.at, listener: ear }); once('jam'); break;
      case 'warn': sound.play('door', { volume: 0.45 * near(ev.at, 34), rate: 1.5 }); once('press'); break;
      case 'press': break;
      case 'shut': {
        const k = near(ev.at, ev.kind === 'gate' ? 60 : 26);
        if (k <= 0) break;
        sound.play('land', { volume: k, rate: 0.6 });
        sound.synth('clang', { volume: 0.5 * k });
        view.shake = Math.max(view.shake, 0.35 * k);
        particles.burst({ ...ev.at, y: ev.at.y - 0.6 }, ['#d8c8a8', '#ffffff'], 14, 7, 0.12, 0.5, 4);
      }
    }
  } else if (ev.type === 'express') {
    if (ev.what === 'warn') { sound.synth('whistle', { volume: 1 }); sound.synth('horn', { volume: 0.6 }); hud.say('TRAIN!', 0.9); once('express'); }
    else if (ev.what === 'go') { sound.synth('rumble', { volume: 1 }); sound.play('whoosh', { volume: 0.9, rate: 0.5 }); view.shake = Math.max(view.shake, 0.4 * near({ x: sim.player.pos.x, z: ev.at.z }, 45)); }
    else if (ev.what === 'hit') { sound.synth('horn', { volume: 0.9 }); sound.synth('clang', { volume: 1 }); view.shake = Math.max(view.shake, 0.9); view.hitStop = Math.max(view.hitStop, 0.1); rumble(input.padDevice, 500, 1, 1); }
    else {
      for (let i = -2; i <= 2; i++) particles.burst({ x: ev.at.x + i * 4, y: ev.at.y, z: ev.at.z }, ['#ffffff', '#ffd23f', '#ff7a3a', '#c8302a', '#2a2a30'], 50, 15, 0.22, 1.3, 8);
      airBursts.start(ev.at, { colour: '#ff8a3a', reach: EXPRESS.blast, jet: false });
      sound.play('explode', { volume: 1, rate: 0.5 });
      sound.synth('erupt', { volume: 1 });
      sound.play('crumble', { volume: 1, rate: 0.6 });
      view.shake = Math.max(view.shake, 1);
      view.hitStop = Math.max(view.hitStop, 0.14);
      rumble(input.padDevice, 900, 1, 1);
      hud.say('END OF THE LINE', 1.6);
      once('wreck');
    }
  } else if (ev.type === 'hammer') {
    if (ev.what === 'aim') { sound.play('wind', { volume: 0.5, rate: 0.7 }); once('hammer'); return; }
    const k = Math.max(0.2, near(ev.at, 45));
    particles.burst({ ...ev.at, y: 0.6 }, ['#d8c8a8', '#ffffff', AXIS_COLOUR[ev.axis]], 46, 16, 0.2, 0.8, 5);
    sound.play('explode', { volume: k, rate: 0.45 });
    sound.play('land', { volume: k, rate: 0.35 });
    view.shake = Math.max(view.shake, 0.95 * k);
    rumble(input.padDevice, 400, k, k);
  } else if (ev.type === 'growHandle') { proportion?.bump(null); sound.play('hit', { volume: 0.7, rate: 0.9 }); }
  else if (ev.type === 'resize') {
    const up = ev.what === 'back' || ev.what === 'giant';
    if (!ev.done) {
      sound.play('glitch', { volume: 0.9, rate: up ? 0.5 : 1.7 });
      sound.play('whoosh', { volume: 1, rate: up ? 0.4 : 1.8 });
      if (up) sound.synth('rumble', { volume: 1 });
      particles.burst(sim.chest(), [AXIS_COLOUR.x, AXIS_COLOUR.y, AXIS_COLOUR.z, '#ffffff'], 60, up ? 14 : 6, 0.14, 1.2, 0);
      rumble(input.padDevice, 1400, 0.5, 0.5);
      if (ev.what === 'shrunk') dialogue.radio(WALKER.shrunk, true);
      if (ev.what === 'small') dialogue.radio(WALKER.act2, true);
      if (ev.what === 'giant') dialogue.radio(WALKER.act3, true);
      return;
    }
    hud.flashBeam();
    // (nothing flying across from the last place; your eye's its own height again)
    sound.play('land', { volume: 1, rate: up ? 0.4 : 1 });
    view.shake = Math.max(view.shake, up ? 0.9 : 0.4);
    if (ev.what === 'shrunk') { hud.note('SMALL', "a fifth of the size. mind the pavement", 3, AXIS_COLOUR.y); dialogue.radio(WALKER.street, false); }
    if (ev.what === 'back') { hud.note('BACK TO SIZE', 'and out through the roofs', 2.4, AXIS_COLOUR.y); sound.play('explode', { volume: 0.9, rate: 0.6 }); dialogue.radio(WALKER.back, true); }
    if (ev.what === 'small') hud.note('ACT 2 · TOO SMALL', 'its handles come down on you: break them while they\'re stuck', 4, AXIS_COLOUR.x);
    if (ev.what === 'giant') hud.note('ACT 3 · TOO BIG', 'both of you. hit it when it\'s stuck', 4, AXIS_COLOUR.z);
  } else if (ev.type === 'scaleCue') {
    switch (ev.what) {
      case 'sweep': sound.play('land', { volume: 0.9, rate: 0.45 }); sound.play('wind', { volume: 0.9, rate: 0.6 }); view.shake = Math.max(view.shake, 0.25); once('sweep'); break;
      case 'swing': sound.play('whoosh', { volume: 1, rate: 0.45 }); break;
      case 'lance': sound.play('wind', { volume: 0.8, rate: 1.3 }); once('lance'); break;
      case 'thrust':
        sound.synth('clang', { volume: 0.9 });
        sound.play('explode', { volume: 0.6, rate: 1.3, at: ev.at, listener: ear });
        particles.burst(ev.at, ['#ffffff', AXIS_COLOUR.z, '#d8c8a8'], 30, 10, 0.14, 0.6, 5);
        view.shake = Math.max(view.shake, 0.45);
        break;
      case 'aim': sound.play('wind', { volume: 0.7, rate: 0.6 }); break;
      case 'tall': sound.play('whoosh', { volume: 0.9, rate: 0.5 }); once('tall'); break;
      case 'fall': sound.synth('whistle', { volume: 0.7 }); break;
      case 'fallen': {
        const b = sim.boss!, w = b.scale!.topple;
        if (w) for (let i = 1; i < 7; i++) for (const s of [-1, 1]) particles.burst({ x: b.pos.x + w.x * i * 5 - w.z * s * 3.6, y: 0.4, z: b.pos.z + w.z * i * 5 + w.x * s * 3.6 }, ['#d8c8a8', '#ffffff', '#8ac070'], 12, 10, 0.18, 0.8, 4);
        sound.play('explode', { volume: 1, rate: 0.4 });
        sound.synth('erupt', { volume: 0.8 });
        view.shake = Math.max(view.shake, 1);
        view.hitStop = Math.max(view.hitStop, 0.06);
        rumble(input.padDevice, 600, 1, 1);
        scaleMesh.thump();
        once('stuck');
        break;
      }
      case 'wide': sound.play('whoosh', { volume: 0.9, rate: 0.7 }); once('wide'); break;
      case 'charge': sound.synth('horn', { volume: 0.9 }); sound.synth('rumble', { volume: 1 }); break;
      case 'crash': sound.synth('clang', { volume: 1 }); sound.play('explode', { volume: 0.9, rate: 0.5 }); view.shake = Math.max(view.shake, 0.7); scaleMesh.jolt(); break;
      case 'speck': sound.synth('pop', { volume: 1 }); hud.note('ACT 4 · TREAD ON IT', '', 3, '#ffd23f'); dialogue.radio(WALKER.speck, true); break;
    }
  }
}

/** Rivet in the walker, and the town under it. */
export function townCues(ev: SimEvent, { ear }: Heard): boolean {
  switch (ev.type) {
    case 'crushed':
      // Through a house (or three): a crunch
      sound.play('crumble', { volume: Math.min(1, 0.45 + ev.n * 0.15), rate: 1.3 + Math.random() * 0.3 });
      break;
    case 'stomp': {
      // Rivet's walker comes down on its foot: a shockwave out to what it reaches, a ring of dust and a thump
      walkerModel.stomped();
      walkerModel.shockwave(ev.at, ev.radius, ev.heavy);
      particles.burst({ ...ev.at, y: ev.at.y + 0.2 }, ['#d8c8a8', '#ffffff', '#ffb040'], 36, 9, 0.12, 0.5, 4);
      sound.play('land', { volume: 1, rate: 0.55 });
      sound.synth('clang', { volume: 0.5 });
      view.shake = Math.max(view.shake, ev.heavy ? 0.5 : 0.35);
      rumble(input.padDevice, 300, 0.8, 0.6);
      break;
    }
    case 'walkerBoost':
      sound.play('whoosh', { volume: 0.5, rate: 0.6 });
      break;
    case 'walkerDash':
      // Boosters sideways: a roar and a kick of dust, and the view stretches
      view.dashKick = Math.max(view.dashKick, 12);
      sound.play('whoosh', { volume: 0.9, rate: 0.75 });
      particles.burst({ ...ev.at, y: ev.at.y + 0.4 }, ['#d8c8a8', '#7fe8ff', '#ffffff'], 18, 5, 0.12, 0.4, 3);
      rumble(input.padDevice, 160, 0.5, 0.3);
      break;
    case 'walkerRam':
      // Straight through it
      particles.burst(ev.at, ['#ffffff', '#ffb040', '#8a8e96', '#3a3f47'], 30, 11, 0.16, 0.6, 8);
      sound.synth('clang', { volume: 0.9 });
      sound.play('land', { volume: 0.8, rate: 0.6 });
      view.shake = Math.max(view.shake, 0.3);
      view.dashKick = Math.max(view.dashKick, 5);
      rumble(input.padDevice, 180, 0.9, 0.7);
      break;
    case 'stretch': case 'express': case 'hammer': case 'resize': case 'growHandle': case 'scaleCue': proportionCue(ev, ear); break;
    case 'scalePunted':
      // Knocked flying: a clang off its cube and a trail of dust
      particles.burst(ev.at, ['#ffffff', '#ff5a3a', '#3a8aff', '#5ad05a'], 30, 10, 0.14, 0.6, 3);
      sound.synth('clang', { volume: 0.9 });
      sound.play('whoosh', { volume: 0.7, rate: 0.6 });
      rumble(input.padDevice, 200, 0.6, 0.9);
      break;
    case 'walkerDive':
      sound.play('whoosh', { volume: 0.9, rate: 0.5 });
      break;
    case 'diveHit':
      // Down on SCALE with the whole weight of it
      particles.burst(ev.at, ['#ffffff', '#ffb040', '#ff5a3a'], 30, 9, 0.12, 0.5, 6);
      sound.play('land', { volume: 1, rate: 0.5 });
      sound.synth('clang', { volume: 0.7 });
      view.shake = Math.max(view.shake, 0.45);
      rumble(input.padDevice, 300, 1, 0.8);
      break;
    case 'rocketLaunch':
      // Off the pods, one after another: a kick in the hands with every one
      walkerModel.rocketFired(ev.side);
      sound.play('whoosh', { volume: 0.55, rate: 1.3 + Math.random() * 0.3 });
      sound.play('chargeShot', { volume: 0.25, rate: 1.8 + Math.random() * 0.3 });
      particles.burst(ev.at, ['#ffffff', '#ffb040', '#a8a0a0', '#5a5050'], 12, 3.5, 0.16, 0.5, -1);
      view.shake = Math.max(view.shake, 0.1);
      rumble(input.padDevice, 70, 0.35, 0.7);
      break;
    case 'shellBurst': {
      // The walker's shell: an electric explosion, a white-blue flash, sparks every way, and lightning into
      // everything it caught
      const d = Math.hypot(ev.at.x - sim.player.pos.x, ev.at.z - sim.player.pos.z);
      const near = Math.max(0.35, 1 - d / 60);
      particles.burst(ev.at, ['#ffffff', '#e4f6ff', '#9fe0ff', '#5fb4ff', '#b080ff'], 80, 22, 0.22, 0.6, 0);
      particles.burst(ev.at, ['#ffffff', '#7fd8ff'], 40, 8, 0.5, 0.35, 0);
      impacts.spawn(ev.at, '#9fe0ff');
      impacts.spawn(ev.at, '#ffffff');
      arcs.dome(ev.at, WALKER_SPEC.shell.burst);
      for (let k = 0; k < 10; k++) {
        // Arcs out into the air too, so it crackles even when it caught nothing
        const a = Math.random() * Math.PI * 2, r = WALKER_SPEC.shell.burst * (0.5 + Math.random() * 0.5);
        arcs.strike(ev.at, { x: ev.at.x + Math.cos(a) * r, y: ev.at.y + Math.random() * 3, z: ev.at.z + Math.sin(a) * r });
      }
      for (const to of ev.arcs) arcs.strike(ev.at, to);
      sound.play('zap', { volume: 0.9, rate: 0.6 + Math.random() * 0.15, at: ev.at, listener: ear });
      sound.play('explode', { volume: 0.55, rate: 1.4, at: ev.at, listener: ear });
      view.shake = Math.max(view.shake, 0.25 * near);
      rumble(input.padDevice, 160, 0.7 * near, 0.9 * near);
      break;
    }
    case 'lifted':
      miniMeshes?.lift(ev.group);
      break;
    case 'grabbed':
      // The beam takes hold: it's torn up off the road, a puff of dust and a hum
      particles.burst(ev.at, ['#d8c8a8', '#7fe8ff', '#ffffff'], 18, 4, 0.1, 0.4, 3);
      sound.play('zap', { volume: 0.6, rate: 1.6 });
      sound.play('whoosh', { volume: 0.5, rate: 1.4 });
      rumble(input.padDevice, 90, 0.2, 0.5);
      if (!said.has('grab')) {
        said.add('grab');
        dialogue.radio(WALKER.grab);
      }
      break;
    case 'thrown':
      sound.play('whoosh', { volume: 0.9, rate: 0.7 });
      rumble(input.padDevice, 120, 0.5, 0.3);
      break;
    case 'toppled': {
      // A tower (or a crane) down across the town: a long crash, a shudder through the ground
      const d = Math.hypot(ev.at.x - sim.player.pos.x, ev.at.z - sim.player.pos.z);
      const near = Math.max(0.3, 1 - d / 70);
      sound.play('explode', { volume: 0.9, rate: 0.5, at: ev.at, listener: ear });
      sound.play('crumble', { volume: 1, rate: 0.55, at: ev.at, listener: ear });
      sound.play('land', { volume: 1, rate: 0.4 });
      view.shake = Math.max(view.shake, 0.5 * near);
      rumble(input.padDevice, 450, 0.9 * near, 0.7 * near);
      if (ev.n >= 2) hud.note(`DOMINO ×${ev.n + 1}`, 'it took the neighbours with it', 2, '#ffb040');
      if (!said.has('timber')) {
        said.add('timber');
        dialogue.radio(WALKER.timber);
      } else if (ev.n >= 3 && !said.has('domino')) {
        said.add('domino');
        dialogue.radio(WALKER.domino);
      }
      break;
    }
    case 'fuelBoom': {
      // A fuel tank goes up: a fireball, black smoke, a ring of flame along the ground
      const d = Math.hypot(ev.at.x - sim.player.pos.x, ev.at.z - sim.player.pos.z);
      const near = Math.max(0.3, 1 - d / 60);
      particles.burst(ev.at, ['#ffffff', '#fff0a0', '#ffd040', '#ff7a20', '#ff4a10'], 90, 16, 0.4, 0.9, -2);
      particles.burst({ ...ev.at, y: 0.3 }, ['#ff7a20', '#ffd040', '#ff4a10'], 40, 12, 0.25, 0.5, 0);
      particles.burst(ev.at, ['#1a1616', '#3a3434', '#5a5050'], 40, 5, 0.7, 2, -3);
      impacts.spawn(ev.at, '#ffb040');
      impacts.spawn({ ...ev.at, y: ev.at.y + 1 }, '#ffffff');
      sound.play('explode', { volume: 1, rate: 0.75 + Math.random() * 0.15, at: ev.at, listener: ear });
      view.shake = Math.max(view.shake, 0.4 * near);
      rumble(input.padDevice, 260, 0.9 * near, 1 * near);
      if (!said.has('fuel')) {
        said.add('fuel');
        dialogue.radio(WALKER.fuel);
      }
      break;
    }
    case 'smashed': {
      // A car (or a tree) landing hard: a fireball for a car, splinters for a tree; and bits of it
      const d = Math.hypot(ev.at.x - sim.player.pos.x, ev.at.z - sim.player.pos.z);
      const near = Math.max(0.35, 1 - d / 60);
      if (ev.kind === 'car') {
        particles.burst(ev.at, ['#ffffff', '#fff0a0', '#ffd040', '#ff7a20', '#ff4a10'], 60, 14, 0.3, 0.7, 4);
        particles.burst(ev.at, ['#3a3434', '#5a5050'], 24, 5, 0.5, 1.2, -2);
      }
      particles.burst(ev.at, [ev.colour, ev.colour, '#141418', '#d8c8a8'], 36, 10, 0.12, 0.9, 8);
      impacts.spawn(ev.at, '#ffb040');
      sound.play('explode', { volume: 0.8, rate: 0.9 + Math.random() * 0.2, at: ev.at, listener: ear });
      sound.play('crumble', { volume: 0.6, at: ev.at, listener: ear });
      view.shake = Math.max(view.shake, 0.3 * near);
      rumble(input.padDevice, 200, 0.9 * near, 0.6 * near);
      break;
    }
    case 'dropshipIn':
      // CULL's drop-ship over the rim: a roar, and Rivet (the first time each)
      sound.play('wind', { volume: 0.7, rate: 0.5 });
      sound.synth('bay', { volume: 0.6 });
      if (!said.has(`ship${ev.n}`)) {
        said.add(`ship${ev.n}`);
        dialogue.radio(WALKER[`dropship${ev.n}`] ?? WALKER.dropship1);
      }
      break;
    case 'shipDrop':
      // A machine beamed down: a red column, a flash on the ground (and its model: it's a new machine)
      enemyMeshes.build(sim.enemies);
      particles.burst(ev.at, ['#ff2a3a', '#ffffff', '#ff8a9a'], 24, 6, 0.12, 0.5, 2);
      impacts.spawn(ev.at, '#ff2a3a');
      sound.play('glitch', { volume: 0.5, rate: 0.7, at: ev.at, listener: ear });
      break;
    case 'dropshipDown':
      // Shot down: it bursts into flame and drops
      particles.burst(ev.at, ['#ffffff', '#ffd040', '#ff7a20', '#ff2a3a'], 70, 14, 0.35, 0.8, 0);
      particles.burst(ev.at, ['#0e0e16', '#3a3434'], 30, 6, 0.6, 1.4, -2);
      sound.play('explode', { volume: 1, rate: 0.7, at: ev.at, listener: ear });
      view.shake = Math.max(view.shake, 0.25);
      if (!said.has('shipDown')) {
        said.add('shipDown');
        dialogue.radio(WALKER.shipDown);
      }
      break;
    case 'dropshipCrash': {
      // Down on the town: the biggest bang there is here
      const d = Math.hypot(ev.at.x - sim.player.pos.x, ev.at.z - sim.player.pos.z);
      const near = Math.max(0.4, 1 - d / 70);
      particles.burst(ev.at, ['#ffffff', '#fff0a0', '#ffd040', '#ff7a20', '#ff4a10'], 120, 22, 0.45, 1.1, 4);
      particles.burst(ev.at, ['#0e0e16', '#3a3434', '#5a5050'], 60, 8, 0.7, 2, -2);
      particles.burst({ ...ev.at, y: ev.at.y + 0.3 }, ['#d8c8a8', '#ffb040'], 60, 28, 0.16, 0.6, 2);
      impacts.spawn(ev.at, '#ffb040');
      impacts.spawn(ev.at, '#ffffff');
      sound.play('explode', { volume: 1, rate: 0.5, at: ev.at, listener: ear });
      sound.play('crumble', { volume: 0.9, rate: 0.7, at: ev.at, listener: ear });
      view.shake = Math.max(view.shake, 0.6 * near);
      rumble(input.padDevice, 450, near, near);
      break;
    }
    case 'rocketBlast': {
      // A RECKONING: a fireball, smoke, a flash and a ring of dust off the ground; felt in the hands
      const d = Math.hypot(ev.at.x - sim.player.pos.x, ev.at.z - sim.player.pos.z);
      const near = Math.max(0.35, 1 - d / 60);
      particles.burst(ev.at, ['#ffffff', '#fff0a0', '#ffd040', '#ff7a20', '#ff4a10'], 70, 16, 0.32, 0.8, 4);
      particles.burst(ev.at, ['#5a5050', '#3a3434', '#8a7a70'], 30, 6, 0.55, 1.4, -2);
      particles.burst({ ...ev.at, y: ev.at.y + 0.2 }, ['#d8c8a8', '#ffb040'], 40, 20, 0.14, 0.45, 2);
      impacts.spawn(ev.at, '#ffb040');
      sound.play('explode', { volume: 0.75, rate: 0.8 + Math.random() * 0.25, at: ev.at, listener: ear });
      view.shake = Math.max(view.shake, 0.35 * near);
      rumble(input.padDevice, 220, 0.95 * near, 0.6 * near);
      break;
    }
    case 'scaleSlam': {
      const d = Math.hypot(sim.player.pos.x - ev.at.x, sim.player.pos.z - ev.at.z);
      particles.burst({ ...ev.at, y: ev.at.y + 0.3 }, ['#ffa040', '#ffffff', '#d8c8a8'], 40, 12, 0.15, 0.6, 3);
      sound.play('explode', { volume: 0.8, rate: 0.6, at: ev.at, listener: ear });
      sound.play('land', { volume: 1, rate: 0.4 });
      view.shake = Math.max(view.shake, 0.5 * Math.max(0.3, 1 - d / 40));
      rumble(input.padDevice, 500, 0.8, 0.8);
      if (!said.has('scaleRing')) {
        said.add('scaleRing');
        dialogue.radio(WALKER.ring);
      }
      break;
    }
    case 'handleHit':
      particles.burst(ev.at, ['#ffffff', ev.axis === 'x' ? '#ff4040' : ev.axis === 'y' ? '#40e060' : '#4080ff'], 6, 5, 0.06, 0.25, 2);
      sound.play('hit', { volume: 0.7, rate: 1.2 });
      if (!said.has('scalePlan')) {
        said.add('scalePlan');
        dialogue.radio(WALKER.plan, true);
      }
      break;
    case 'handleBroke': {
      const colour = ev.axis === 'x' ? '#ff4040' : ev.axis === 'y' ? '#40e060' : '#4080ff';
      particles.burst(ev.at, ['#ffffff', colour, colour, '#fff27a'], 40, 10, 0.16, 1.2, 6);
      scaleMesh.jolt();
      sound.play('weakHit');
      sound.play('explode', { volume: 0.7, rate: 1.3, at: ev.at, listener: ear });
      view.hitStop = WEAK_HIT_STOP;
      view.shake = Math.max(view.shake, 0.4);
      break;
    }
    case 'scaleShrink':
      sound.play('glitch', { volume: 0.7, rate: 1.6 });
      sound.play('whoosh', { volume: 0.7, rate: 1.4 });
      if (ev.left === 0 || !said.has('scaleShrink')) dialogue.radio(ev.left === 0 ? WALKER.last : WALKER.shrink, true);
      said.add('scaleShrink');
      break;
    case 'scaleGrow':
      sound.play('whoosh', { volume: 0.8, rate: 0.5 });
      sound.play('glitch', { volume: 0.5, rate: 0.5 });
      view.shake = Math.max(view.shake, 0.25);
      if (!said.has('scaleGrow')) {
        said.add('scaleGrow');
        dialogue.radio(WALKER.grow, true);
      }
      break;
    case 'scaleDash':
      sound.play('whoosh', { volume: 0.6, rate: 1.1, at: ev.at, listener: ear });
      break;
    default: return false;
  }
  return true;
}
