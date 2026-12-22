// A word in your ear, if you've been stood at something a while. (The radio says it once, and you may have been busy.)
import { C, D, E, WORKS } from '../levels/depthworks';
import { canDrop } from '../game/react';
import { guardsLeft } from '../game/sim/works';
import { DEPTHWORKS } from '../story/script';
import { dialogue, hud } from './stage';
import { chapter, sim } from './load';

interface Word { id: string; say: string; title: string; sub: string }

/** First after this long there, then every so often (s). */
const AFTER = 22, AGAIN = 40;
let at = '', there = 0, next = AFTER, left = -1;

/** What you'd be stuck on, stood where you are. */
function stuckOn(z: number): Word | null {
  if (z < C.one.z0 && z > C.two.z0) return { id: 'crane', say: 'craneHelp', title: 'THE CRANE', sub: 'one viewport on the crane, one on the panel beside it · walk in when the lights are green' };
  if (z < D.z0 && z > D.z1) {
    const on = guardsLeft(sim, WORKS.returns.gate);
    const walks = on.some(canDrop);
    if (!walks && !on.some((e) => e.kind === 'sentry')) return null;
    return !walks
      ? { id: 'posts', say: 'returnsPosts', title: 'SEND THEIR SHOTS BACK', sub: 'one viewport on the wall behind you, one on a wall facing them · then step aside' }
      : { id: 'floor', say: 'returnsFloor', title: 'DROP THEM DOWN THE HOLE', sub: 'one viewport on the ceiling over the hole, one in the floor in front of you' };
  }
  if (z < E.z0 && z > E.z1 && !sim.culled.has('gate:belt')) return { id: 'belt', say: 'beltHelp', title: 'CATCH THE CUBE', sub: "one viewport on the panel at the belt's end, one on the ceiling over the plate" };
  return null;
}

/** In Returns: how many there are to go, each time that changes. */
function tally(z: number): void {
  if (z > D.z0 || z < D.z1) { left = -1; return; }
  const n = guardsLeft(sim, WORKS.returns.gate).length;
  if (n !== left && n > 0) hud.note(`${n} ${n === 1 ? 'MACHINE' : 'MACHINES'} LEFT`, "the door opens when they're all gone", left < 0 ? 5 : 2, '#ff8a7a');
  left = n;
}

export function nudge(dt: number): void {
  const w = chapter === 'depthworks' ? stuckOn(sim.player.pos.z) : null;
  if (chapter === 'depthworks') tally(sim.player.pos.z);
  if ((w?.id ?? '') !== at) { at = w?.id ?? ''; there = 0; next = AFTER; }
  if (!w || sim.dying > 0 || dialogue.up) return;
  there += dt;
  if (there < next) return;
  next = there + AGAIN;
  dialogue.radio(DEPTHWORKS[w.say]);
  hud.note(w.title, w.sub, 7, '#5cff9a');
}
