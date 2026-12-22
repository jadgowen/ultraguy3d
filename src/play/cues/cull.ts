// Behind everything: MESH's wires, the made places, and CULL, all the way to the end.
import * as THREE from 'three';
import { type SimEvent } from '../../game/sim';
import { MESH_COLOURS } from '../../render/meshboss';
import { type MeshCue } from '../../game/meshboss';
import { type Boss } from '../../game/boss';
import { BOSS_DEFS } from '../../game/boss';
import { CULL } from '../../game/cull';
import { MISSION8, MISSION9 } from '../../story/script';
import { FINALE } from '../../game/finale';
import { type FinaleCue, STYLE } from '../../render/finale';
import type { Vec3 } from '../../game/collision';
import { rumble } from '../../gamepad';
import { WEAK_HIT_STOP, airBursts, dialogue, hud, input, particles, sound, view } from '../stage';
import {
  chapter, clipMesh, cullMesh, edgeMesh, enemyMeshes, faceMesh, meshBossMesh, normalMesh, penroseMesh, rayMesh, said, sayOnce, scaleMesh,
  sim, vertexMesh,
} from '../load';
import { bossBlow } from './blows';
import type { Heard } from './heard';

/** What a boss is drawn with. (Their meshes keep it to themselves.) */
export function bossRoots(b: Boss): THREE.Object3D[] {
  const of = (m: unknown, ...keys: string[]) => keys.map((k) => k.split('.').reduce((o: unknown, q) => (o as Record<string, unknown>)?.[q], m)).filter((o): o is THREE.Object3D => o instanceof THREE.Object3D);
  switch (b.kind) {
    case 'vertex': return of(vertexMesh, 'root');
    case 'edge': return of(edgeMesh, 'root');
    case 'face': return of(faceMesh, 'root');
    case 'ray': return of(rayMesh, 'root');
    case 'normal': return of(normalMesh, 'root');
    case 'clip': return of(clipMesh, 'me.root');
    case 'mesh': return of(meshBossMesh, 'body', 'heartGem');
    case 'scale': return of(scaleMesh, 'root');
    case 'vantage': return of(penroseMesh, 'body', 'core', 'halo');
    case 'cull': return b.cull?.full?.stage === 'inside' ? of(cullMesh, 'lensRoom.root') : of(cullMesh, 'root', 'fullRoot');
    default: return [];
  }
}

/** A boss's end, seen and heard: things going inside it; the cut; and off it goes. */
export function finaleCue(what: FinaleCue, at: Vec3): void {
  const b = sim.boss!, c = STYLE[b.kind]!.colours, big = STYLE[b.kind]!.far / 9;
  const near = () => ({ x: at.x + (Math.random() - 0.5) * 3 * big, y: at.y + (Math.random() - 0.5) * 3 * big, z: at.z + (Math.random() - 0.5) * 3 * big });
  switch (what) {
    case 'start':
      view.hitStop = Math.max(view.hitStop, 0.14);
      particles.burst(at, c, 40, 9 * big + 3, 0.12, 0.9, 1);
      sound.play('explode', { volume: 0.8, rate: 1.3 });
      sound.music(null);
      view.shake = Math.max(view.shake, 0.5);
      rumble(input.padDevice, 350, 0.9, 1);
      break;
    case 'crack': {
      if (b.kind === 'fog' || b.kind === 'depth' || b.kind === 'edge') break; // (EDGE: not a sound)
      const q = near(), t = b.t / FINALE[b.kind]!.breakAt;
      particles.burst(q, c, 12, 5 + 3 * big, 0.09, 0.5, b.kind === 'cull' ? 0 : 4);
      if (b.kind === 'vertex') sound.play('jump', { volume: 0.7, rate: 0.6 + t * 1.1 });
      else if (b.kind === 'clip' || b.kind === 'mesh') sound.play('glitch', { volume: 0.55, rate: 0.7 + t * 0.8 });
      else if (b.kind === 'vantage') sound.play('select', { volume: 0.8, rate: 0.6 + t });
      else if (b.kind === 'cull') sound.synth('clang', { volume: 0.4 + t * 0.3 });
      else sound.play('explode', { volume: 0.3 + t * 0.25, rate: 1.5 - t * 0.4 });
      view.shake = Math.max(view.shake, 0.12 + t * 0.22);
      rumble(input.padDevice, 70, 0.3 * t, 0.5 * t);
      break;
    }
    case 'cut':
      view.rayWhite = Math.max(view.rayWhite, 0.55);
      sound.play('whoosh', { volume: 1, rate: 1.9 });
      sound.synth('clang', { volume: 0.7 });
      view.hitStop = Math.max(view.hitStop, 0.22);
      break;
    case 'break':
      if (b.kind === 'depth') break; // (it's got its own)
      if (b.kind === 'fog') { sound.play('wind', { volume: 1, rate: 0.7 }); particles.burst(at, c, 60, 12, 0.14, 2.4, -1); break; }
      view.hitStop = Math.max(view.hitStop, 0.06);
      if (b.kind === 'edge') { sound.play('wind', { volume: 0.9, rate: 1.2 }); particles.burst(at, c, 50, 5, 0.08, 1.8, 0.5); break; }
      if (b.kind === 'face') sound.play('chargeShot', { volume: 0.9, rate: 0.7 });
      if (b.kind === 'mesh' || b.kind === 'vantage') sound.synth('whistle', { volume: 0.7 });
      if (b.kind === 'ray') view.rayWhite = Math.max(view.rayWhite, 0.7);
      if (b.kind === 'cull') { view.rayWhite = Math.max(view.rayWhite, 0.85); sound.play('crumble', { volume: 1, rate: 0.6 }); }
      // (FACE: in, first: it goes when it's all the way in)
      window.setTimeout(() => {
        if (!sim.finale && sim.boss?.mode !== 'dead') return;
        bossBlow(at, { power: 1.2, colour: c[0], ring: b.kind !== 'cull' });
        particles.burst(at, c, 70, 9 + 5 * big, 0.14, 1.6, b.kind === 'ray' || b.kind === 'cull' ? -1 : 3);
        airBursts.start(at, { colour: c[1], reach: 7 * big + 2, jet: false });
        sound.play('explode', { volume: 1, rate: 0.55 });
        sound.synth('erupt', { volume: 0.7 });
        view.shake = Math.max(view.shake, 0.8);
        rumble(input.padDevice, 700, 1, 1);
      }, b.kind === 'face' ? 640 : 0);
      break;
    case 'name':
      if (b.kind === 'cull') hud.say('SEEN', 3);
      else hud.say(`${BOSS_DEFS[b.kind].name} DEFEATED`, 2.6);
      break;
  }
}

/** Which note the next point you light plays (they go up). */
let webNote = 0;

/** What MESH does, seen and heard. */
function meshCue(what: MeshCue, at: { x: number; y: number; z: number }, ear: THREE.Vector3): void {
  const near = Math.max(0, 1 - Math.hypot(at.x - ear.x, at.y - ear.y, at.z - ear.z) / 45), m = sim.boss!.mesh!, tint = MESH_COLOURS[m.form];
  const once = (id: string) => { if (chapter === 'mission8' && !said.has(`mesh-${id}`)) { said.add(`mesh-${id}`); dialogue.radio(MISSION8[id], true); } };
  const boom = (colours: string[], n: number, k: number) => { particles.burst({ ...at, y: at.y + 0.3 }, colours, n, 11, 0.13, 0.8, 6); view.shake = Math.max(view.shake, k * (0.4 + near)); };
  const from = { at, listener: ear, reach: 45 };
  switch (what) {
    case 'mark': sound.synth('whistle', { volume: 0.7, rate: 0.4, ...from }); rumble(input.padDevice, 300, 0.4, 0.8); once('under'); break;
    case 'up': boom(['#ff3b5a', '#ffffff', '#7f93ff', tint], 60, 0.4); sound.play('explode', { volume: 0.9, rate: 0.7, ...from }); break;
    case 'shape': boom([tint, '#ffffff'], 26, 0.12); sound.play('glitch', { volume: 0.8, rate: 0.7 + Math.random() * 0.5 }); break;
    case 'thorns': sound.play('whoosh', { volume: 0.8, rate: 1.1, ...from }); once('vertex'); break;
    case 'land': bossBlow(at, { power: m.act === 2 ? 1 : 0.8, colour: '#ff5a1f', ring: false }); sound.play('punch', { volume: 1, rate: m.act === 2 ? 0.35 : 0.6, ...from }); break;
    case 'line': sound.play('chargeShot', { volume: 0.7, rate: 1.4, ...from }); once('edge'); break;
    case 'lunge': sound.play('whoosh', { volume: 1, rate: 0.7, ...from }); break;
    case 'look': sound.synth('whistle', { volume: 0.5, rate: 0.9, ...from }); once('ray'); break;
    case 'shot': sound.play('zap', { volume: 0.7, rate: 0.9, ...from }); break;
    case 'stuck': sound.play('glitch', { volume: 0.5, rate: 1.4, ...from }); break;
    case 'under': sound.play('door', { volume: 0.7, rate: 0.6, ...from }); break;
    case 'drain':
      sound.play('crumble', { volume: 1, rate: 0.4 });
      sound.synth('bay', { volume: 0.8, rate: 0.4, ...from });
      hud.note('THE PLUGHOLE', 'run up out of it · shoot the heart', 2.6, '#ff5a7a');
      once('drain');
      break;
    case 'maw': boom(['#ff3b5a', '#ffffff'], 50, 0.6); sound.play('punch', { volume: 1, rate: 0.5 }); break;
    case 'gather':
      sound.play('crumble', { volume: 1, rate: 0.35 });
      sound.play('whoosh', { volume: 1, rate: 0.3 });
      view.shake = Math.max(view.shake, 0.5);
      view.hitStop = WEAK_HIT_STOP;
      dialogue.radio(MISSION8.gather, true);
      break;
    case 'stands':
      sound.synth('bay', { volume: 1, rate: 0.3, ...from });
      view.shake = Math.max(view.shake, 0.6);
      rumble(input.padDevice, 900, 0.9, 0.7);
      hud.note('MESH IS YOU', 'your buster · your boots · your blade', 4, '#9fb0ff');
      break;
    case 'step': sound.play('punch', { volume: 0.5 + near * 0.4, rate: 0.3, ...from }); view.shake = Math.max(view.shake, 0.12 * near); break;
    case 'aim': sound.play('chargeShot', { volume: 0.9, rate: 0.45, ...from }); once('buster'); break;
    case 'beam': sound.play('explode', { volume: 1, rate: 0.8 }); sound.play('zap', { volume: 1, rate: 0.4 }); view.shake = Math.max(view.shake, 0.45); break;
    case 'crouch': sound.play('door', { volume: 0.9, rate: 0.4, ...from }); once('boots'); break;
    case 'raise': sound.synth('whistle', { volume: 0.7, rate: 0.6, ...from }); once('blade'); break;
    case 'sweep': sound.play('whoosh', { volume: 1, rate: 0.45 }); break;
    case 'tired': sound.play('land', { volume: 0.8, rate: 0.5, ...from }); once('tired'); break;
    case 'net':
      boom(['#8fa6ff', '#ffffff', '#ffb02e'], 90, 0.5);
      sound.play('crumble', { volume: 1, rate: 0.6 });
      sound.play('glitch', { volume: 1, rate: 0.4 });
      view.hitStop = WEAK_HIT_STOP;
      dialogue.radio(MISSION8.net, true);
      break;
    case 'closed': hud.note('THE LOOSE END', 'Ray Line it · pull', 3.4, '#ffc24a'); break;
    case 'pull': {
      boom(['#ffc24a', '#ffffff', '#8fa6ff'], 70, 0.6);
      sound.play('weakHit');
      sound.play('whoosh', { volume: 1, rate: 1.2 });
      view.hitStop = WEAK_HIT_STOP;
      hud.say(m.pulls >= 2 ? 'ONCE MORE!' : 'PULL!', 1.6);
      if (m.pulls >= 2) once('last');
      break;
    }
    case 'needle': sound.synth('whistle', { volume: 0.3, rate: 1.6, ...from }); break;
    case 'stitch': sound.play('punchBlock', { volume: 0.7, rate: 1.4, ...from }); particles.burst({ ...at, y: at.y + 0.1 }, ['#dfe6ff', '#ff3b4a'], 12, 6, 0.08, 0.4, 6); view.shake = Math.max(view.shake, 0.12 * near); break;
  }
}

/**
 * CULL's cinematic, filmed: over your shoulder as it shows itself; wide and circling as the walls go; low
 * across the floor as it breaks apart; in close on its lens for its last words; then back to you. Each shot
 * crossfades into the next. `t`: seconds into it. Null once it's handing back (the last stretch).
 */
/** How long the cinematic that's playing runs. */
/** FULL VIEW's echoes: each lieutenant's colour. */
const ECHO_COLOURS = { depth: '#9adfff', edge: '#ff5ae0', vertex: '#7cff6a' } as const;

/** What CULL does, seen and heard (src/game/cull.ts). */
function cullCue(what: Extract<SimEvent, { type: 'cull' }>['what'], at: Vec3, ear: Vec3): void {
  const from = { at, listener: ear, facing: sim.player.yaw }, WHITE = ['#ffffff', '#8ab0ff', '#3a4ae0'];
  switch (what) {
    case 'throw':
      particles.burst(at, WHITE, 16, 6, 0.12, 0.6, 0);
      sound.play('whoosh', { volume: 1, rate: 0.45, ...from, reach: 40 });
      sound.synth('clang', { volume: 0.4 });
      if ((sim.boss?.cull?.panels.length ?? 0) > 1) sayOnce('cross', MISSION9.cross);
      break;
    case 'by': sound.play('whoosh', { volume: 0.9, rate: 0.7 }); view.shake = Math.max(view.shake, 0.15); break;
    case 'panelHit':
      particles.burst(at, [...WHITE, '#ff2a3a'], 30, 8, 0.12, 0.6, 4);
      sound.play('punch', { volume: 1, rate: 0.6 });
      sound.play('crumble', { volume: 0.8, rate: 1.3 });
      view.shake = Math.max(view.shake, 0.45);
      break;
    case 'bare':
      hud.note('NOTHING ON!', 'HIT IT', 1.4, '#8ab0ff');
      particles.burst(at, WHITE, 40, 8, 0.12, 0.8, 2);
      sound.play('pip_startle', { volume: 0.7, rate: 1.1 });
      sound.play('glitch', { volume: 0.9, rate: 0.7, ...from });
      sayOnce('bare', MISSION9.bare);
      break;
    case 'armour':
      sound.synth('clang', { volume: 0.7 });
      sound.play('chargeShot', { volume: 0.5, rate: 0.6, ...from });
      if (said.has('bare')) sayOnce('armour', MISSION9.armour);
      break;
    case 'volley': sound.play('select', { volume: 0.6, rate: 0.7, ...from }); break;
    case 'second':
      sound.play('glitch', { volume: 1, rate: 0.4 });
      hud.say('THE PICTURES', 1.8);
      view.shake = Math.max(view.shake, 0.35);
      sayOnce('second', MISSION9.second);
      break;
    case 'split':
      for (const q of sim.boss?.cull?.pictures ?? []) particles.burst({ x: q.at.x, y: q.at.y + 2, z: q.at.z }, ['#ffffff', '#8a8a96'], 10, 3, 0.08, 0.4, 0);
      sound.play('glitch', { volume: 0.9, rate: 0.8 });
      sound.play('select', { volume: 0.8, rate: 0.5 });
      sayOnce('split', MISSION9.split);
      break;
    case 'caught':
      particles.burst(at, ['#ffffff', '#8a8a96', '#ff2a3a'], 40, 8, 0.11, 0.6, 0);
      sound.play('punchBlock', { volume: 1, rate: 0.6 });
      hud.note('GOT IT!', '', 0.9, '#ffffff');
      view.shake = Math.max(view.shake, 0.4);
      view.hitStop = WEAK_HIT_STOP;
      sayOnce('caught', MISSION9.caught);
      break;
    case 'wrong':
      particles.burst(at, ['#ffffff', '#c8d0ff', '#ff2a3a'], 50, 9, 0.12, 0.6, 1);
      sound.play('explode', { volume: 0.8, rate: 1.3, ...from });
      sound.play('glitch', { volume: 0.7, rate: 1.4 });
      sayOnce('wrong', MISSION9.wrong);
      break;
    case 'flashWarn':
      hud.note('SMILE', 'GET BEHIND SOMETHING', 1.5, '#ff2a3a');
      sound.play('chargeShot', { volume: 1, rate: 0.5 });
      sound.synth('whistle', { volume: 0.4 });
      sayOnce('flashWarn', MISSION9.flashWarn);
      break;
    case 'flash':
      view.rayWhite = 0.95;
      sound.play('zap', { volume: 1, rate: 0.4 });
      sound.play('explode', { volume: 0.7, rate: 0.6 });
      view.shake = Math.max(view.shake, 0.4);
      break;
    case 'burnt': sound.play('punch', { volume: 1, rate: 0.5 }); view.shake = Math.max(view.shake, 0.6); sayOnce('burnt', MISSION9.burnt); break;
    case 'sheltered': hud.note('SPENT!', 'HIT IT', 1, '#8ab0ff'); sayOnce('sheltered', MISSION9.sheltered); break;
    case 'inside':
      view.rayWhite = 1;
      hud.say('IN THROUGH THE LENS', 2.4);
      sound.play('whoosh', { volume: 1, rate: 0.35 });
      sound.play('glitch', { volume: 1, rate: 0.3 });
      view.shake = Math.max(view.shake, 0.6);
      sayOnce('inside', MISSION9.inside);
      break;
    case 'irisWarn': sound.play('deflect', { volume: 0.9, rate: 0.4 }); sound.synth('whistle', { volume: 0.35 }); if (!said.has('irisNote')) { said.add('irisNote'); hud.note('ITS IRIS', 'GET TO THE MIDDLE', 1.6, '#ff3a4a'); } break;
    case 'iris': particles.burst(at, ['#ff2a3a', '#ffffff'], 20, 6, 0.1, 0.5, 2); sound.play('punch', { volume: 0.9, rate: 0.8 }); view.shake = Math.max(view.shake, 0.35); break;
  }
}

function cosmosCue(what: Extract<SimEvent, { type: 'cosmos' }>['what'], at: Vec3, ear: Vec3): void {
  const from = { at, listener: ear, facing: sim.player.yaw }, WHITE = ['#ffffff', '#8ab0ff', '#3a4ae0'];
  switch (what) {
    case 'span': sound.play('select', { volume: 0.7, rate: 0.7 }); sound.synth('clang', { volume: 0.4 }); break;
    case 'panel': sound.play('whoosh', { volume: 0.7, rate: 0.5, ...from, reach: 34 }); break;
    case 'by': sound.play('whoosh', { volume: 0.7, rate: 0.8 }); break;
    case 'hit':
      particles.burst(at, [...WHITE, '#ff2a3a'], 26, 7, 0.12, 0.6, 4);
      sound.play('punch', { volume: 1, rate: 0.6 });
      view.shake = Math.max(view.shake, 0.4);
      break;
    case 'rolling': hud.note('ROLLING', 'STAY IN THE PICTURE', 1.6, '#ff2a3a'); sound.play('ready', { volume: 0.8, rate: 0.8 }); sound.music('chase'); break;
    case 'arrived': hud.say('CUT!', 1.4); sound.play('checkpoint', { volume: 0.8 }); sound.music('cullwalk'); sayOnce('arrived', MISSION9.arrived); break;
    case 'warn': sound.play('chargeShot', { volume: 0.8, rate: 0.55, ...from, reach: 70 }); break;
    case 'open': sound.play('zap', { volume: 1, rate: 0.4, ...from, reach: 80 }); view.shake = Math.max(view.shake, 0.2); view.rayWhite = Math.max(view.rayWhite, 0.1); break;
    case 'burnt': particles.burst(at, ['#fff4d8', '#ff8a3a', '#ffffff'], 26, 6, 0.1, 0.6, -2); sound.play('punch', { volume: 0.9, rate: 0.7 }); view.rayWhite = Math.max(view.rayWhite, 0.45); view.shake = Math.max(view.shake, 0.35); break;
    case 'out':
      hud.say('LIGHTS OUT', 1.8);
      particles.burst(at, ['#fff4d8', '#ff8a3a', '#c8a050'], 90, 14, 0.2, 1.4, 5);
      sound.play('explode', { volume: 1, rate: 0.6 });
      sound.play('crumble', { volume: 0.9, rate: 0.6 });
      view.shake = Math.max(view.shake, 0.6);
      sayOnce('shutterOut', MISSION9.shutterOut);
      break;
    case 'light': sound.play('bubble', { volume: 0.7, rate: 0.4 }); break;
    case 'heavy': sound.play('land', { volume: 0.7, rate: 0.6 }); break;
  }
}

/** The stare: the screen whiting out as CULL's light goes. */
const stareWhite = (() => {
  const d = document.createElement('div');
  d.style.cssText = 'position:fixed;inset:0;background:#fff;opacity:0;pointer-events:none;z-index:5;';
  document.body.appendChild(d);
  return d;
})();

export function syncWhiteout(dt: number): void {
  view.rayWhite = Math.max(0, view.rayWhite - dt * (view.rayWhite > 0.6 ? 0.45 : 0.9));
  const white = view.rayWhite;
  stareWhite.style.opacity = white < 0.005 ? '0' : white.toFixed(3);
}

/** What CULL does to the floor, the view, and you. */
export function cullCues(ev: SimEvent, { ear }: Heard): boolean {
  switch (ev.type) {
    case 'cull': cullCue(ev.what, ev.at, ear); break;
    case 'cosmos': cosmosCue(ev.what, ev.at, ear); break;
    case 'hollowCalled':
      enemyMeshes.build(sim.enemies); // (a new machine: its model)
      particles.burst(ev.at, ['#c89cff', '#7a3cff', '#ffffff'], 16, 3, 0.06, 0.5, 0);
      sound.play('glitch', { volume: 0.5, rate: 0.45, at: ev.at, listener: ear, facing: sim.player.yaw });
      if (!said.has('hollows')) {
        said.add('hollows');
        dialogue.radio(MISSION9.hollows, true);
      }
      break;
    case 'cullRises':
      // It doesn't fall
      particles.burst(ev.at, ['#ffffff', '#ff2a3a', '#06060a'], 50, 7, 0.12, 0.8, 0);
      sound.music(null);
      sound.play('glitch', { volume: 1, rate: 0.4 });
      sound.synth('clang', { volume: 0.6 });
      view.shake = Math.max(view.shake, 0.6);
      view.hitStop = WEAK_HIT_STOP * 2;
      dialogue.radio(MISSION9.rise, true);
      break;
    case 'cullBeat':
      if (ev.beat === 'cores') {
        sound.play('chargeShot', { volume: 0.8, rate: 0.4 });
        dialogue.radio(MISSION9.cores, true);
      } else if (ev.beat === 'unfold') {
        sound.play('crumble', { volume: 1, rate: 0.4 });
        view.shake = Math.max(view.shake, 0.5);
        dialogue.radio(MISSION9.unfold, true);
      } else {
        particles.burst(ev.at, ['#ffffff', '#f4f4ff', '#ff2a3a'], 60, 10, 0.12, 1.2, 0);
        sound.play('zap', { volume: 1, rate: 0.35 });
        view.shake = Math.max(view.shake, 0.7);
        dialogue.radio(MISSION9.open, true);
      }
      break;
    case 'fullView':
      sound.music('finalboss');
      if (!said.has('fullView')) {
        said.add('fullView');
        dialogue.radio(MISSION9.fullView, true);
      } else dialogue.radio(MISSION9.fullAgain, true);
      break;
    case 'cullFramed':
      sound.play('select', { volume: 0.7, rate: 0.6 });
      if (!said.has('framed')) {
        said.add('framed');
        dialogue.radio(MISSION9.framed, true);
      }
      break;
    case 'cullCaptured':
      particles.burst(ev.at, ['#ffffff', '#ff2a3a'], 30, 6, 0.1, 0.5, 0);
      sound.play('punch', { volume: 1, rate: 0.5 });
      view.shake = Math.max(view.shake, 0.5);
      view.hitStop = WEAK_HIT_STOP;
      hud.note('CAPTURED', 'KEEP OUT OF ITS FRAME', 1.1, '#ff2a3a');
      if (!said.has('captured')) {
        said.add('captured');
        dialogue.radio(MISSION9.captured, true);
      }
      break;
    case 'lensHit':
      particles.burst(ev.at, ['#ffffff', '#ff2a3a', '#f4f4ff', '#06060a'], 70, 10, 0.14, 1, 0);
      sound.play('punchBlock', { volume: 1, rate: 0.5 });
      sound.play('glitch', { volume: 0.9, rate: 0.5 });
      view.shake = Math.max(view.shake, 0.8);
      view.hitStop = WEAK_HIT_STOP * 2;
      sayOnce(ev.left > CULL.hp / 2 ? 'lens1' : 'lens2', ev.left > CULL.hp / 2 ? MISSION9.lens1 : MISSION9.lens2);
      break;
    case 'cullEcho': {
      // One of its lieutenants, played back
      const name = ev.kind.toUpperCase();
      particles.burst(ev.at, ['#ffffff', '#ff2a3a', ECHO_COLOURS[ev.kind]], 40, 6, 0.1, 0.6, 0);
      sound.play('glitch', { volume: 0.9, rate: 0.55 });
      sound.play('chargeShot', { volume: 0.6, rate: 0.7 });
      hud.note(`ECHO: ${name}`, ev.kind === 'depth' ? 'KEEP MOVING' : 'JUMP IT', 1.4, ECHO_COLOURS[ev.kind]);
      const key = ev.kind === 'depth' ? 'echoDepth' : ev.kind === 'edge' ? 'echoEdge' : 'echoVertex';
      if (!said.has(key)) {
        said.add(key);
        dialogue.radio(MISSION9[key], true);
      }
      break;
    }
    case 'echoStrike':
      particles.burst(ev.at, ['#ffffff', ECHO_COLOURS[ev.kind]], 24, 6, 0.1, 0.5, 2);
      sound.play(ev.kind === 'depth' ? 'zap' : 'punchBlock', { volume: 0.7, rate: ev.kind === 'depth' ? 0.8 : 0.5, at: ev.at, listener: ear, facing: sim.player.yaw });
      if (ev.kind === 'vertex') view.shake = Math.max(view.shake, 0.4);
      break;
    case 'tileWarn':
      sound.play('glitch', { volume: 0.3, rate: 1.4, at: ev.at, listener: ear, facing: sim.player.yaw });
      break;
    case 'tileGone':
      particles.burst(ev.at, ['#ffffff', '#ff2a3a', '#06060a'], 14, 4, 0.12, 0.6, -2);
      sound.play('whoosh', { volume: 0.5, rate: 0.6, at: ev.at, listener: ear, facing: sim.player.yaw });
      break;
    case 'tileBack':
      particles.burst(ev.at, ['#d8dcff', '#ffffff'], 8, 3, 0.08, 0.4, 2);
      sound.play('zap', { volume: 0.25, rate: 1.6, at: ev.at, listener: ear, facing: sim.player.yaw });
      break;
    case 'tileDropped':
      particles.burst(ev.at, ['#ffffff', '#5c5c68', '#06060a'], 16, 5, 0.15, 0.9, -6);
      sound.play('crumble', { volume: 0.6, rate: 0.6, at: ev.at, listener: ear });
      break;
    case 'tileShift':
      sound.synth('rumble', { volume: 0.7, at: ev.at, listener: ear });
      view.shake = Math.max(view.shake, 0.15);
      if (!said.has('shuffle')) {
        said.add('shuffle');
        dialogue.radio(MISSION9.shuffle, true);
      }
      break;
    case 'floorCracked':
      // The floor comes apart: every seam at once
      sound.play('explode', { volume: 0.9, rate: 0.5 });
      sound.synth('rumble', { volume: 1 });
      view.shake = Math.max(view.shake, 0.6);
      break;
    case 'tileZapMarked':
      sound.play('glitch', { volume: 0.45, rate: 1.9, at: ev.at, listener: ear, facing: sim.player.yaw });
      if (chapter === 'mission9' && !said.has('zap')) {
        said.add('zap');
        dialogue.radio(MISSION9.zap, true);
      }
      break;
    case 'tileZapped':
      particles.burst({ ...ev.at, y: ev.at.y + 0.3 }, ['#ffb020', '#ffe0a0', '#ffffff'], 18, 7, 0.1, 0.45, 6);
      sound.play('zap', { volume: 0.7, rate: 0.7, at: ev.at, listener: ear, facing: sim.player.yaw });
      break;
    case 'tileZapHit':
      view.shake = Math.max(view.shake, 0.25);
      if (chapter === 'mission9' && !said.has('zapHit')) {
        said.add('zapHit');
        dialogue.radio(MISSION9.zapHit, true);
      }
      break;
    case 'ringFormed':
      sound.synth('erupt', { volume: 0.9 });
      view.shake = Math.max(view.shake, 0.4);
      if (!said.has('ring')) {
        said.add('ring');
        dialogue.radio(MISSION9.ring, true);
      }
      break;
    case 'web': {
      const near = Math.max(0, 1 - Math.hypot(ev.at.x - ear.x, ev.at.y - ear.y, ev.at.z - ear.z) / 40);
      const once = (id: string, lines: (typeof MISSION8)[string]) => { if (!said.has(`web-${id}`)) { said.add(`web-${id}`); dialogue.radio(lines, true); } };
      if (ev.what === 'lit') {
        particles.burst(ev.at, ['#ffc24a', '#ffffff', '#8ff0ff'], 18, 6, 0.09, 0.5, 0);
        sound.play('pickup', { volume: 0.7, rate: 1.5 + (webNote++ % 6) * 0.13 });
      } else if (ev.what === 'filled') {
        particles.burst(ev.at, ['#8ff0ff', '#5a7cff', '#ffffff'], 14, 5, 0.08, 0.45, 0);
        sound.play('door', { volume: 0.25 + near * 0.35, rate: 1.7 });
      } else if (ev.what === 'undone') {
        particles.burst(ev.at, ['#ff3b5a', '#8ff0ff'], 16, 6, 0.08, 0.5, 5);
        sound.play('glitch', { volume: 0.2 + near * 0.4, rate: 1.6 });
      } else if (ev.what === 'pulled') {
        sound.play('whoosh', { volume: 1, rate: 1.4 });
        sound.play('glitch', { volume: 0.7, rate: 0.8 });
        hud.say('UNRAVELLED!', 1.4);
        view.shake = Math.max(view.shake, 0.25);
      } else if (ev.what === 'unravelled') sound.play('crumble', { volume: 0.7, rate: 1.6 });
      else if (ev.what === 'wake') {
        sound.synth('bay', { volume: 0.9, rate: 0.4, at: ev.at, listener: ear, reach: 60 });
        view.shake = Math.max(view.shake, 0.35);
        rumble(input.padDevice, 600, 0.7, 0.5);
        hud.note("IT'S UNDER YOU", 'three pins hold the sheet up · shoot them out', 4, '#ff5a7a');
        dialogue.radio(MISSION8.awake, true);
        sound.music('chase');
      } else if (ev.what === 'mark') {
        sound.synth('whistle', { volume: 0.6, rate: 0.4, at: ev.at, listener: ear, reach: 40 });
        rumble(input.padDevice, 300, 0.4, 0.8);
      } else if (ev.what === 'burst') {
        particles.burst(ev.at, ['#ff3b5a', '#ffffff', '#7f93ff'], 50, 12, 0.12, 0.8, 8);
        sound.play('explode', { volume: 0.9, rate: 0.7, at: ev.at, listener: ear, reach: 40 });
        view.shake = Math.max(view.shake, 0.2 + near * 0.35);
      } else if (ev.what === 'pin') {
        const left = sim.web!.pins.filter((q) => !q).length;
        particles.burst(ev.at, ['#ffc24a', '#ffffff'], 40, 9, 0.12, 0.8, 4);
        sound.play('explode', { volume: 0.8, rate: 1.3 });
        sound.play('whoosh', { volume: 0.8, rate: 0.7 });
        view.shake = Math.max(view.shake, 0.35);
        hud.say(left ? `${left} PIN${left > 1 ? 'S' : ''} LEFT` : 'THAT WAS THE LAST ONE · ONTO THE SHEET', left ? 1.6 : 3);
        if (!left) dialogue.radio(MISSION8.loose, true);
      } else if (ev.what === 'drop') {
        sound.play('crumble', { volume: 1, rate: 0.5 });
        sound.play('whoosh', { volume: 1, rate: 0.3 });
        sound.synth('bay', { volume: 1, rate: 0.35, at: ev.at, listener: ear, reach: 80 });
        view.shake = Math.max(view.shake, 0.6);
        rumble(input.padDevice, 1600, 0.7, 0.6);
        hud.say('HOLD ON', 2.4);
      } else if (ev.what === 'down') {
        sound.play('punch', { volume: 1, rate: 0.4 });
        view.shake = Math.max(view.shake, 0.5);
        dialogue.radio(MISSION8.down, true);
        sound.music('backface');
      }
      if (ev.what === 'undone') once('undone', MISSION8.undone);
      break;
    }
    case 'mesh': meshCue(ev.what, ev.at, ear); break;
    default: return false;
  }
  return true;
}
