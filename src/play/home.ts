// Home, and the Hauler: trophies to hang, hide and seek with Pip, the beach ball, what's changed since you were last in.
import * as THREE from 'three';
import { type SimEvent } from '../game/sim';
import { MISSIONS, type Chapter } from '../levels';
import { BALL, SEEK, TROPHIES, hangTrophy, seekMedal, trophiesToHang, trophiesUp } from '../game/home';
import { SEEK_LINES } from '../story/home';
import { bestOf } from '../game/range';
import { HAULER, type Line } from '../story/script';
import type { Vec3 } from '../game/collision';
import { storeSave } from '../save';
import { WATER, camera, dialogue, hud, particles, save, sound } from './stage';
import { hanging, homeToys, seekHold, setHanging, setSeekHold, sim, storyMeshes } from './load';
import { mode } from './flow';

/** The broken Ultra Gun's smoke and sparks, in third person: till the next of each. */
/** The range's count (the number last shown) and how long its clock stays up after a run. */
export let rangeCount = 0;
export let rangeHold = 0;

/** Where home is: the workshop in Act 1; after Mission 2, the way home (where it's gone); then the Hauler. */
export function homeBase(): Chapter {
  if (!save.done.includes('mission2')) return 'hub';
  return save.done.includes('homecoming') ? 'hauler' : 'homecoming';
}

/** Between Missions 4 and 5: the fog came into the Hauler and took Pip. */
export function pipTaken(): boolean {
  return save.met.includes('pipTaken') && save.done.includes('mission4') && !save.done.includes('mission5');
}

/** The trophy wall: what's on it, and how many spaces are left. */
export function trophyWall(): Line[] {
  const got = trophiesUp(save).map((t) => t.what), left = TROPHIES.length - got.length;
  if (!left) return HAULER.wall9;
  const list = got.length > 1 ? `${got.slice(0, -1).join(', ')}, and ${got[got.length - 1]}` : got[0] ?? 'nothing yet';
  return [
    { who: 'WALL', text: `THE TROPHY WALL. ${list[0].toUpperCase()}${list.slice(1)}.` },
    { who: 'WALL', text: left === 1 ? 'One space to go: the one in the middle.' : `${left} spaces to go, counting the one in the middle.` },
  ];
}

export function hangNext(): void {
  const t = hangTrophy(save);
  if (!t) {
    setHanging(null);
    return;
  }
  storeSave(save);
  storyMeshes.trophies?.show(trophiesUp(save), t);
  const at = storyMeshes.trophies!.at(new THREE.Vector3());
  particles.burst(at, ['#ffe0a0', '#ffffff', MISSIONS.find((m) => m.id === t.by)?.colour ?? '#ffd23f'], 26, 2.4, 0.04, 0.8, 2);
  sound.synth('clang', { volume: 0.4, rate: 1.5 });
  sound.play('checkpoint', { volume: 0.55 });
  const left = trophiesToHang(save).length;
  setHanging(left ? 0.5 : null);
  if (left) return;
  const up = trophiesUp(save).length;
  hud.note(up === TROPHIES.length ? 'THE WALL IS FULL' : `${up} OF ${TROPHIES.length} ON THE WALL`, t.what, 4, '#ffd23f');
}

let seekCount = 0;
export function updateHomeToys(dt: number): void {
  if (hanging !== null && setHanging(hanging - dt)! <= 0) hangNext();
  setSeekHold(Math.max(0, seekHold - dt));
  const s = sim.seek;
  if (s?.running && s.t < 0) {
    const n = Math.ceil(-s.t);
    if (n < seekCount) {
      seekCount = n;
      hud.say(String(n), 0.9);
      sound.play('select', { volume: 0.5, rate: 0.9 });
    }
  }
  document.body.classList.toggle('eyes-shut', !!s?.running && s.t < 0 && mode === 'playing');
  homeToys?.update(dt, sim.ball, s, camera.position);
}

/** Hide and seek: what's just happened. */
export function seekCue(ev: Extract<SimEvent, { type: 'seek' }>, ear: Vec3): void {
  const near = { at: ev.at, listener: ear, facing: sim.player.yaw };
  switch (ev.cue) {
    case 'start':
      seekCount = SEEK.count + 1;
      storyMeshes.setPip(false);
      sim.away.add('pip');
      break;
    case 'go':
      hud.say('READY OR NOT!', 1.4);
      hud.note('FIND PIP', `look right at it, ${SEEK.finds} times · listen for it`, 5, '#9af0e0');
      break;
    case 'chirp':
      sound.play('pip_chirp', { volume: 1, reach: 26, ...near });
      break;
    case 'found':
    case 'done':
      particles.burst(ev.at, ['#9af0e0', '#ffffff', '#ffd23f'], 26, 5, 0.07, 0.6, 2);
      sound.play('pip_startle', { volume: 0.8 });
      sound.play('checkpoint', { volume: 0.6, rate: 0.9 + ev.found * 0.08 });
      homeToys?.found(ev.at);
      if (ev.cue === 'found') hud.say(['', 'THERE!', 'THERE YOU ARE!', 'GOT YOU!', 'ONE MORE!'][ev.found] ?? 'THERE!', 1.2);
      break;
    case 'out':
      hud.say('TIME', 2);
      break;
  }
  if (ev.cue !== 'done' && ev.cue !== 'out') return;
  storyMeshes.setPip(true);
  sim.away.delete('pip');
  setSeekHold(5);
  if (ev.cue === 'out') return;
  const { best, record } = bestOf(save.seekBest, ev.time), got = seekMedal(ev.time);
  save.seekBest = best;
  let pay = earnOnce('seekClear') ? SEEK.firstClear : 0;
  for (const m of SEEK.medals) if (got && m.time >= got.time && earnOnce(`seek-${m.id}`)) pay += m.bolts;
  save.bolts += pay;
  storeSave(save);
  hud.say(`${ev.time.toFixed(2)}s`, 3);
  hud.note(got ? `FOUND YOU · ${got.name}` : 'FOUND YOU', `${record ? 'A NEW BEST' : `BEST ${best.toFixed(2)}s`}${pay ? ` · +${pay} BOLTS` : ''}`, 5, got?.colour ?? '#9af0e0');
  dialogue.radio(SEEK_LINES.won);
}

/** The first time only. (For what's paid once.) */
export function earnOnce(id: string): boolean {
  if (save.met.includes(id)) return false;
  save.met.push(id);
  return true;
}

/** The beach ball: a pat, a bounce, a splash; and how long it's been up. */
export function ballCue(ev: Extract<SimEvent, { type: 'ball' }>, ear: Vec3): void {
  const near = { at: ev.at, listener: ear, facing: sim.player.yaw };
  if (ev.cue === 'touch') {
    sound.play('punchBlock', { volume: 0.5, rate: 1.5 + Math.min(12, ev.n) * 0.05, ...near });
    if (ev.n < 3) return;
    hud.say(`KEEP IT UP ×${ev.n}`, 1.1);
    for (const m of BALL.marks) {
      if (ev.n !== m.n || !earnOnce(`ball-${m.n}`)) continue;
      save.bolts += m.bolts;
      storeSave(save);
      hud.note(`${m.n} IN A ROW`, `+${m.bolts} BOLTS`, 4, '#ffd23f');
      sound.play('checkpoint', { volume: 0.7 });
    }
    return;
  }
  if (ev.cue === 'splash') {
    sound.play('splash', { volume: 0.6, ...near });
    particles.burst(ev.at, WATER, 14, 4, 0.07, 0.5, 6);
  } else sound.play('land', { volume: 0.35, rate: 1.5, ...near });
  if (ev.n >= 3 && ev.n > save.ballBest) {
    save.ballBest = ev.n;
    storeSave(save);
    hud.note(`×${ev.n}`, 'your best yet', 2.4, '#ffd23f');
  }
}

/** The last mission done, in story order (or HOMECOMING): what Rivet and Pip have on their minds. */
export function latest(): string {
  const m = [...MISSIONS].reverse().find((x) => save.done.includes(x.id) && x.id !== 'mission1' && x.id !== 'mission2');
  return m?.id ?? 'homecoming';
}

// (Changed from elsewhere)
export function setRangeHold(to: typeof rangeHold): typeof rangeHold { return (rangeHold = to); }
export function setRangeCount(to: typeof rangeCount): typeof rangeCount { return (rangeCount = to); }
