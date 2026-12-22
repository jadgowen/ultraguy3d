// The blows: a boss's landing, a machine's death, and what the stages' own machines and their champions do.
import { cardFrom } from '../cards';
import type { ChampKind } from '../../game/champion';
import { type SimEvent } from '../../game/sim';
import { DEPTHWORKS, CHAMPS, WALKER, MACHINES } from '../../story/script';
import { keysFor, padKindOf, padName } from '../../keys';
import type { Vec3 } from '../../game/collision';
import { storeSave } from '../../save';
import { rumble } from '../../gamepad';
import { WEAK_HIT_STOP, airBursts, camera, dialogue, hud, input, particles, save, settings, sound, view } from '../stage';
import { bout, chapter, floorUnder, said, sayOnce, sim } from '../load';
import { playing } from '../flow';

/** A kill freezes it a beat too (a CRIT or a blast's, longer); not again for a moment, so a rampage doesn't stutter. */
const KILL_STOP = { plain: 0.035, big: 0.06, walker: 0.025, gap: 0.22 };

/**
 * A boss's heavy blows (slams, landings, bursts, strikes), and how hard each lands (1: the heaviest) in the boss's
 * colour. On top of each one's own effects: see bossBlow.
 */
export const BOSS_BLOWS: Partial<Record<SimEvent['type'], { power: number; colour: string; ring?: boolean }>> = {
  // (VERTEX's shockwave is its own ring, and the only one: its ordinary hops land with none, so a ring always means jump)
  vertexWave: { power: 0.8, colour: '#ff5a1f', ring: false },
  edgeSlam: { power: 1, colour: '#ff5a6a' }, edgeLunge: { power: 0.6, colour: '#ff5a6a' }, edgeSlash: { power: 0.45, colour: '#ff5a6a' },
  faceBurst: { power: 1, colour: '#5fe0ff' },
   depthBurst: { power: 1, colour: '#5fb4ff' }, depthColumn: { power: 0.7, colour: '#5fb4ff' },
  scaleSlam: { power: 1, colour: '#ffd23f' },
  echoStrike: { power: 0.8, colour: '#ffffff' }, floorCracked: { power: 1, colour: '#ffffff' },
};

/** How far off a boss's blow is still felt (m, at full power), and the freeze when one lands right by you (s). */
const BLOW = { range: 20, stop: 0.05 };

/** A boss's blow lands at `at`: a shockwave ring out flat over the floor in its colour, dust thrown up, a deep boom
 *  and a thump; close by (more, the closer and heavier), the view jolted and kicked wide, a rumble, and right by you
 *  a beat of freeze. */
export function bossBlow(at: Vec3, b: { power: number; colour: string; ring?: boolean }): void {
  const floor = floorUnder(at.x, at.y + 0.5, at.z) ?? at.y;
  const ground = { x: at.x, y: floor + 0.06, z: at.z };
  if (b.ring !== false) airBursts.start(ground, { colour: b.colour, reach: 3 + 4 * b.power, jet: false });
  particles.burst(ground, ['#c9d2dc', '#9aa6b4', b.colour], Math.round(10 + 16 * b.power), 5 + 4 * b.power, 0.08, 0.5, 6);
  const c = sim.chest();
  const near = Math.max(0, 1 - Math.hypot(c.x - at.x, c.y - at.y, c.z - at.z) / (BLOW.range * (0.5 + 0.5 * b.power)));
  sound.play('explode', { volume: 0.25 + 0.3 * b.power, rate: 0.55, at, listener: camera.position });
  if (near <= 0) return;
  sound.play('land', { volume: 0.5 * b.power * near, rate: 0.5 });
  view.shake = Math.max(view.shake, 0.35 * b.power * near);
  view.dashKick = Math.max(view.dashKick, 4 * b.power * near);
  rumble(input.padDevice, Math.round(120 + 220 * b.power * near), 0.8 * b.power * near, 0.6 * b.power * near);
  if (near > 0.75 && b.power >= 0.9) view.hitStop = Math.max(view.hitStop, BLOW.stop);
}

/** An enemy going up: its shockwave ring's reach (m), how many embers, how loud the boom, how hard its parts are
 *  thrown away from you (m/s); a big or critical kill's, and how far it kicks the view out (degrees). */
export const KILL_BLAST = { plain: { ring: 1.6, embers: 10, boom: 0.3, throw: 4 }, big: { ring: 2.6, embers: 20, boom: 0.55, throw: 7 }, fov: 3 };
export let killStopWait = 0;

/** OVERDRIVE's key, as the player knows it (the pad's button with a pad; nothing on a phone: it's a button there). */
export function ultraKey(): string {
  if (input.padActive) return settings.pad.ultra[0] ? padName(settings.pad.ultra[0], padKindOf(input.padDevice?.id)) : '';
  return keysFor(settings.keys, 'ultra').split(' / ')[0];
}

/** A kill's freeze-frame, kick and rumble. */
export function killFeel(big: boolean): void {
  if (killStopWait <= 0) {
    view.hitStop = Math.max(view.hitStop, sim.walker ? KILL_STOP.walker : big ? KILL_STOP.big : KILL_STOP.plain);
    killStopWait = KILL_STOP.gap;
  }
  view.shake = Math.max(view.shake, big ? 0.12 : 0.06);
  rumble(input.padDevice, big ? 140 : 90, big ? 0.6 : 0.4, big ? 0.5 : 0.3);
}

/** The first time one of CULL's newer machines notices you, Rivet says how to beat it (once a save). */
export function machineTips(): void {
  if (!chapter || bout || dialogue.talking) return;
  const c = sim.chest();
  for (const e of sim.enemies) {
    if (!e.alive || !e.aware || !MACHINES[e.kind] || save.met.includes(`machine:${e.kind}`)) continue;
    if (Math.hypot(e.pos.x - c.x, e.pos.z - c.z) > 24) continue;
    save.met.push(`machine:${e.kind}`);
    storeSave(save);
    dialogue.radio(MACHINES[e.kind]!);
    return;
  }
}

/** What each machine was doing last frame, for its sounds (a warden's bash, a burrower coming up...). */
const machineWas = new WeakMap<object, { state?: string; telegraph: number; dig: number }>();
const bombsHeard = new WeakSet<object>();

/** The stages' own machines (src/game/kin.ts): what each does, heard, and a bit of it seen. */
export function kinCue(ev: { kind: string; what: string; at: Vec3 }): void {
  const at = ev.at, o = { at, listener: camera.position };
  const puff = (c: string[], n: number, v = 4, size = 0.07) => particles.burst({ x: at.x, y: at.y - 0.4, z: at.z }, c, n, v, size, 0.5, 8);
  switch (`${ev.kind} ${ev.what}`) {
    case 'jack wind': sound.play('ready', { volume: 0.5, rate: 1.7, ...o }); break;
    case 'jack pop': sound.synth('pop', { volume: 1, ...o }); sound.play('jump', { volume: 0.7, rate: 0.7, ...o }); particles.burst({ x: at.x, y: at.y + 0.5, z: at.z }, ['#ffcf3a', '#2a5ac8', '#d8364a', '#ffffff'], 16, 6, 0.08, 0.7, 9); break;
    case 'jack shut': sound.play('door', { volume: 0.4, rate: 2, ...o }); break;
    case 'jack hop': case 'thumper drop': sound.play('whoosh', { volume: ev.what === 'drop' ? 0.8 : 0.2, rate: ev.what === 'drop' ? 0.6 : 1.4, ...o }); break;
    case 'ripsaw wind': sound.play('chargeShot', { volume: 0.55, rate: 1.5, ...o }); break;
    case 'ripsaw cut': sound.play('zap', { volume: 0.6, rate: 0.5, ...o }); puff(['#ffb040', '#ffffff', '#ff7a20'], 16, 7, 0.05); break;
    case 'ripsaw clang': case 'ripsaw jam': sound.synth('clang', { volume: 0.7, ...o }); puff(['#ffb040', '#ffffff'], 14, 6, 0.05); break;
    case 'puffer wind': sound.play('bubble', { volume: 0.8, rate: 0.6, ...o }); break;
    case 'puffer burst': sound.synth('pop', { volume: 1, ...o }); particles.burst(at, ['#ffffff', '#bfe8ff', '#e8a23a'], 18, 5, 0.08, 0.6, 1); break;
    case 'moth wind': case 'crane wind': sound.play('select', { volume: 0.5, rate: ev.kind === 'moth' ? 2 : 1.3, ...o }); break;
    case 'moth dive': case 'crane dart': case 'needle sew': case 'moon throw': sound.play('whoosh', { volume: 0.7, rate: ev.kind === 'needle' ? 1.7 : 1.2, ...o }); break;
    case 'crane stick': sound.play('punchBlock', { volume: 0.5, rate: 1.6, ...o }); puff(['#ffffff', '#f0a8c0'], 8, 3); break;
    case 'wisp out': case 'wisp lit': sound.play('select', { volume: 0.35, rate: ev.what === 'lit' ? 0.7 : 0.45, ...o }); particles.burst(at, ['#4affb0', '#a8ffdc'], 12, 2, 0.06, 0.6, -1); break;
    case 'wisp wind': case 'needle wind': case 'moon wind': sound.play('chargeShot', { volume: 0.4, rate: 1.3, ...o }); break;
    case 'thumper wind': case 'tank wind': sound.play('ready', { volume: 0.6, rate: ev.kind === 'tank' ? 1.3 : 0.5, ...o }); break;
    case 'thumper slam': bossBlow(at, { power: 0.45, colour: '#b080ff' }); puff(['#6a6478', '#9a94a8', '#e0b040'], 18, 6, 0.1); break;
    case 'hatch wind': if (!said.has('hatch')) { said.add('hatch'); dialogue.radio(DEPTHWORKS.hatch); } sound.play('ready', { volume: 0.5, rate: 0.8, ...o }); sound.play('glitch', { volume: 0.3, rate: 0.6, ...o }); break;
    case 'hatch punch': sound.synth('pop', { volume: 0.8, ...o }); sound.play('whoosh', { volume: 0.9, rate: 0.8, ...o }); break;
    case 'hatch caught': sound.synth('clang', { volume: 0.6, ...o }); break;
    case 'hatch shut': sound.play('door', { volume: 0.4, rate: 1.7, ...o }); break;
    case 'stutter mark': sound.play('glitch', { volume: 0.35, rate: 1.4, ...o }); break;
    case 'stutter snap': sound.play('glitch', { volume: 0.7, rate: 0.8, ...o }); particles.burst(at, ['#30ffd0', '#ff40c0'], 12, 5, 0.09, 0.35, 0); break;
    case 'strider wind': if (!said.has('strider')) { said.add('strider'); dialogue.radio(WALKER.strider); } sound.play('ready', { volume: 0.9, rate: 0.7, ...o }); break;
    case 'strider dodge': case 'strider blade': sound.play('whoosh', { volume: 0.9, rate: ev.what === 'blade' ? 0.6 : 0.95, ...o }); puff(['#ff8a50', '#ffffff', '#d8c8a8'], 14, 5, 0.14); if (ev.what === 'blade') sound.play('zap', { volume: 0.6, rate: 0.6, ...o }); break;
    case 'strider leap': sound.play('jump', { volume: 0.8, rate: 0.5, ...o }); break;
    case 'strider missiles': sound.play('chargeShot', { volume: 0.7, rate: 1.5, ...o }); sound.play('whoosh', { volume: 0.8, rate: 1.4, ...o }); break;
    case 'strider vent': sound.play('whoosh', { volume: 0.7, rate: 2.1, ...o }); sound.play('door', { volume: 0.5, rate: 0.7, ...o }); particles.burst({ x: at.x, y: at.y + 1.2, z: at.z }, ['#ffffff', '#d8dce4', '#ff9a50'], 22, 4, 0.22, 0.9, -2); break;
    case 'tank fire': sound.play('explode', { volume: 0.35, rate: 1.9, ...o }); particles.burst({ x: at.x, y: at.y + 0.8, z: at.z }, ['#ffffff', '#c8c8c8', '#ffcf3a'], 10, 3, 0.1, 0.5, -1); break;
    case 'needle tight': sound.play('zap', { volume: 0.4, rate: 1.8, ...o }); break;
    case 'moon plates': sound.synth('clang', { volume: 0.4, ...o }); break;
  }
}

/** The newer machines' sounds, from what they're doing (src/audio.ts synth). */
export function machineSounds(): void {
  if (!playing) return;
  const ear = camera.position;
  for (const e of sim.enemies) {
    if (!e.alive || (e.kind !== 'warden' && e.kind !== 'bomber' && e.kind !== 'burrower')) continue;
    const was = machineWas.get(e) ?? { state: e.state, telegraph: 0, dig: 0 };
    const at = e.pos;
    if (e.kind === 'warden' && e.state === 'bash' && was.state !== 'bash') sound.synth('bash', { volume: 0.8, at, listener: ear });
    if (e.kind === 'bomber' && e.telegraph > 0 && was.telegraph <= 0) sound.synth('bay', { volume: 0.7, at, listener: ear, reach: 12 });
    if (e.kind === 'burrower') {
      if (e.state === 'rise' && was.state !== 'rise') sound.synth('rumble', { volume: 1, at, listener: ear, reach: 10 });
      if (e.state === 'up' && was.state !== 'up') {
        sound.synth('erupt', { volume: 0.9, at, listener: ear });
        particles.burst({ x: at.x, y: at.y - 0.3, z: at.z }, ['#5c4a38', '#7a7068', '#3a2e22'], 22, 6, 0.12, 0.7, 14);
      }
      // Digging: a rumble now and then, under the floor
      const digging = e.state === 'under' && Math.hypot(e.vel.x, e.vel.z) > 0.1;
      was.dig = digging ? was.dig - 1 / 60 : 0;
      if (digging && was.dig <= 0) {
        was.dig = 0.65;
        sound.synth('rumble', { volume: 0.45, at, listener: ear, reach: 7 });
      }
    }
    was.state = e.state;
    was.telegraph = e.telegraph;
    machineWas.set(e, was);
  }
  for (const s of sim.enemyShots) {
    if (s.look !== 'bomb' || bombsHeard.has(s)) continue;
    bombsHeard.add(s);
    sound.synth('whistle', { volume: 0.8, at: s.pos, listener: ear, reach: 14 });
  }
}

/** The set, being struck (src/game/cosmos.ts). */
/** What each champion's colours are, for its bits. */
const CHAMP_BITS: Record<ChampKind, string[]> = {
  wrecker: ['#ffb020', '#4a4e56', '#ff6a20'], snips: ['#c8d0da', '#d02838', '#ffffff'], index: ['#f2e4c4', '#5a1c22', '#e0b040'], ringer: ['#a8783a', '#ffd890', '#a8e0ea'], zfight: ['#30e8ff', '#ff40d0', '#ffffff'],
  windup: ['#2f9aa0', '#d8402c', '#f0b830'], tessellate: ['#f4ecdc', '#2a2838', '#ffc030'], bobbin: ['#8a90ff', '#e0e4ff', '#ff4a6a'], cursor: ['#ffffff', '#4a90ff', '#0a0a10'], stamp: ['#ff3a4a', '#8a5a34', '#e8c070'],
};

/** A champion: it starts, what it's doing (heard, mostly), its soft part showing, the end of it. */
export function champCue(ev: Extract<SimEvent, { type: 'champ' }>, ear: Vec3): void {
  const c = sim.champ!, at = ev.at, from = { at, listener: ear, facing: sim.player.yaw, reach: 45 }, bits = CHAMP_BITS[ev.kind], lines = CHAMPS[ev.kind];
  const thump = (power: number, ring = false) => bossBlow(at, { power, colour: bits[0], ring });
  switch (ev.what) {
    case 'start':
      hud.say(c.spec.name, 2.4);
      hud.note('MINIBOSS', c.spec.hint, 4.2, '#ff8a3a');
      sound.synth('horn', { volume: 0.8, rate: 0.8 });
      sound.synth('rumble', { volume: 1, ...from });
      view.shake = Math.max(view.shake, 0.25);
      rumble(input.padDevice, 300, 0.7, 0.5);
      dialogue.radio(lines.start, true);
      break;
    case 'open':
      sound.play('ready', { volume: 0.9, rate: 1.3 });
      hud.note('NOW!', '', 0.9, '#ffd23f');
      sayOnce(`champ-${ev.kind}`, lines.open);
      break;
    case 'dead':
      sound.play('explode', { volume: 1, rate: 0.6 });
      sound.synth('clang', { volume: 0.9 });
      particles.burst(at, bits, 60, 9, 0.2, 1.2, 6);
      view.hitStop = Math.max(view.hitStop, WEAK_HIT_STOP * 1.5);
      view.shake = Math.max(view.shake, 0.5);
      rumble(input.padDevice, 900, 0.9, 0.8);
      break;
    case 'done':
      cardFrom(ev.kind, true);
      hud.say(`${c.spec.name}: DONE FOR`, 2.4);
      thump(1, true);
      particles.burst(at, [...bits, '#ffffff'], 160, 13, 0.26, 1.8, 7);
      sound.play('explode', { volume: 1, rate: 0.45 });
      sound.play('checkpoint', { volume: 0.9 });
      view.shake = Math.max(view.shake, 0.6);
      dialogue.radio(lines.done, true);
      break;
    // Heavy things landing
    case 'wall': case 'floor': thump(1); sound.play('explode', { volume: 0.8, rate: 0.5, ...from }); sound.synth(ev.kind === 'ringer' ? 'bash' : 'clang', { volume: 0.9, ...from }); break;
    case 'stab': case 'stomp': case 'click': thump(0.7); sound.play('punch', { volume: 1, rate: 0.5, ...from }); break;
    case 'step': thump(ev.kind === 'windup' ? 0.35 : 0.15); sound.synth('clang', { volume: 0.45, rate: 0.7, ...from }); break;
    case 'clash': sound.synth('clang', { volume: 1, rate: 1.6, ...from }); sound.play('deflect', { volume: 0.9, rate: 0.6, ...from }); thump(0.4); break;
    case 'clap': thump(0.8); sound.play('door', { volume: 1, rate: 0.5, ...from }); particles.burst(at, ['#f2e4c4', '#e8d8b0'], 30, 6, 0.2, 1.4, 2); break;
    case 'punch': thump(0.5); sound.play('punchBlock', { volume: 1, rate: 0.6, ...from }); break;
    case 'delete': particles.burst(at, ['#4a90ff', '#ffffff'], 50, 8, 0.2, 0.7, -2); sound.play('glitch', { volume: 1, rate: 0.5, ...from }); break;
    case 'met': particles.burst(at, bits, 40, 8, 0.14, 0.7, 2); sound.synth('cullzap', { volume: 0.8, ...from }); view.hitStop = Math.max(view.hitStop, 0.08); view.shake = Math.max(view.shake, 0.3); break;
    case 'trip': particles.burst(at, bits, 40, 8, 0.12, 0.9, 5); sound.synth('bash', { volume: 0.9, ...from }); view.shake = Math.max(view.shake, 0.25); break;
    // Its tolling
    case 'toll': sound.synth('clang', { volume: 0.9, rate: 0.35, ...from }); sound.synth('horn', { volume: 0.35, rate: 0.5, ...from }); break;
    // About to
    case 'wind': case 'wide': case 'over': case 'aim': case 'poise': case 'off': case 'gape': case 'guns': sound.play('chargeShot', { volume: 0.6, rate: 0.8, ...from }); break;
    case 'swing': case 'leap': case 'snip': case 'spin': case 'fall': case 'roll': case 'dive': case 'dash': case 'window': sound.play('whoosh', { volume: 1, rate: 0.6, ...from }); break;
    case 'page': sound.play('whoosh', { volume: 0.6, rate: 1.8, ...from }); break;
    case 'read-ripples': hud.note('RIPPLES', 'jump', 1.3, '#f2e4c4'); sound.play('select', { volume: 0.6, rate: 0.7 }); break;
    case 'read-columns': hud.note('COLUMNS', 'keep moving', 1.3, '#f2e4c4'); sound.play('select', { volume: 0.6, rate: 0.7 }); break;
    case 'read-type': hud.note('TYPE', 'stand in the gap', 1.3, '#f2e4c4'); sound.play('select', { volume: 0.6, rate: 0.7 }); break;
    case 'ripple': case 'type': sound.play('shoot', { volume: 0.7, rate: 0.5, ...from }); break;
    case 'columns': sound.play('crumble', { volume: 0.7, rate: 0.7, ...from }); break;
    case 'throw': case 'shot': sound.play('enemyShot', { volume: 0.7, rate: ev.kind === 'zfight' ? 1.4 : 0.8, ...from }); break;
    case 'zap': sound.play('zap', { volume: 0.8, rate: 1.3 }); break;
    case 'drag': case 'grab': sound.play('select', { volume: 0.8, rate: 1.2 }); break;
    case 'selected': hud.note('SELECTED', 'get out of the box', 1, '#4a90ff'); sound.play('hurt', { volume: 0.4, rate: 2 }); break;
    case 'busy': hud.note('NOT RESPONDING', '', 1.2, '#ffcf70'); sound.play('glitch', { volume: 0.8, rate: 0.5, ...from }); break;
    case 'stop': if (ev.kind === 'windup') sound.synth('whistle', { volume: 0.5, rate: 0.5, ...from }); else sound.play('land', { volume: 0.8, rate: 0.7, ...from }); break;
    case 'free': case 'wake': case 'rise': case 'down': case 'settle': case 'split': sound.play('door', { volume: 0.7, rate: 0.7, ...from }); break;
    case 'left': hud.note(c.spec.name, 'settles back down', 1.6, '#9aa6b4'); break;
  }
}

// (Changed from elsewhere)
export function setKillStopWait(to: typeof killStopWait): typeof killStopWait { return (killStopWait = to); }
