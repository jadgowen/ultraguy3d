// What just happened (src/game/sim.ts's events), seen, heard and felt. Each kind's in the file for where it happens; this
// goes round them.
import type { SimEvent } from '../../game/sim';
import { sim } from '../load';
import { camera } from '../stage';
import { bladeCues } from './blades';
import { boutCues } from './bout';
import { BOSS_BLOWS, bossBlow, machineSounds, machineTips } from './blows';
import { cullCues } from './cull';
import { darkCues } from './dark';
import { depthCues } from './depthworks';
import { fightCues } from './fight';
import type { Heard } from './heard';
import { homeCues } from './home';
import { railCues } from './rails';
import { reefCues } from './reef';
import { stageCues } from './stage';
import { townCues } from './town';
import { trickCues } from './tricks';
import { turningCues } from './turning';

/** Each says whether it was one of its own. */
const CUES: readonly ((ev: SimEvent, heard: Heard) => boolean)[] = [boutCues, fightCues, stageCues, bladeCues, railCues, trickCues, townCues, turningCues, cullCues, depthCues, reefCues, darkCues, homeCues];

export function present(): void {
  machineTips();
  machineSounds();
  const events = sim.drain();
  const chargeShot = events.find((e) => e.type === 'chargeShot') as { level: number } | undefined;
  const heard: Heard = { events, gotWeapon: events.some((e) => e.type === 'weaponGot' || e.type === 'toolGot'), chargeShot, charged: !!chargeShot, ear: camera.position };
  for (const ev of events) {
    const blow = BOSS_BLOWS[ev.type];
    if (blow && 'at' in ev && ev.at) bossBlow(ev.at, blow);
    CUES.some((cue) => cue(ev, heard));
  }
}
