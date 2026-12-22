// A word in your ear, if you've been stood at something a while. (The radio says it once, and you may have been busy.)
import { C } from '../levels/depthworks';
import { DEPTHWORKS } from '../story/script';
import { dialogue, hud } from './stage';
import { chapter, sim } from './load';

/** First after this long there, then every so often (s). */
const AFTER = 22, AGAIN = 40;
let there = 0, next = AFTER;

export function nudge(dt: number): void {
  const p = sim.player.pos;
  if (chapter !== 'depthworks' || p.z > C.one.z0 || p.z < C.two.z0) { there = 0; next = AFTER; return; }
  if (sim.dying > 0 || dialogue.up) return;
  there += dt;
  if (there < next) return;
  next = there + AGAIN;
  dialogue.radio(DEPTHWORKS.craneHelp);
  hud.note('THE CRANE', "one viewport on the crane, one on the panel beside it · walk in when the lights are green", 7, '#5cff9a');
}
