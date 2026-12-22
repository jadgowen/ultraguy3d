// What you hear, decided a frame at a time: whose tune it is (a champion's, or the stage's), how far the music's shut away
// (under water, paused, his hands over his eyes, everything slowed down to line up a shot), who's talking over it, and how
// much of the place comes through. The making of it's in src/audio.ts, src/band.ts and src/ambience.ts.
import type { Sound } from '../audio';
import type { Sim } from '../game/sim';
import { HEAT, type TuneId } from '../game/score';

export interface Hearing {
  /** Playing, or standing about on the title. */
  mode: string;
  flying: boolean;
  underwater: boolean;
  /** Somebody's line's up. */
  talking: boolean;
}

/** Whose tune it is, if it's anybody's but the stage's; how it's going for them. */
export function tuneNow(sim: Pick<Sim, 'champ' | 'mini' | 'deep'>): { id: TuneId; hot: boolean } | null {
  const c = sim.champ;
  if (c?.state === 'on') return { id: c.spec.kind, hot: c.hp <= c.max * HEAT.from };
  const m = sim.mini;
  if (m?.state === 'on') return { id: 'bulwark', hot: m.wave >= m.spec.waves.length / 2 };
  const l = sim.deep?.lure;
  if (l && l.mode !== 'sleep' && l.mode !== 'stuck') return { id: 'lure', hot: l.hits > 0 };
  return null;
}

export function soundscape(sound: Sound, sim: Sim, h: Hearing): void {
  const on = h.mode !== 'title' && h.mode !== 'crawl' && h.mode !== 'loading', tune = on && !h.flying && sim.dying <= 0 ? tuneNow(sim) : null;
  const won = sim.champ?.state === 'dying' || sim.champ?.state === 'done' || sim.mini?.state === 'done' || sim.deep?.lure?.mode === 'stuck';
  // (He's down: it waits where it is, rather than starting again as he gets up)
  if (tune || !(on && sim.dying > 0 && tuneNow(sim))) sound.champion(tune?.id ?? null, tune?.hot, on && won);
  const away = on && h.mode !== 'playing', shut = !!sim.seek?.running && sim.seek.t < 0;
  sound.mix(away ? 0.55 : h.underwater ? 0.6 : shut ? 0.75 : sim.viewports && sim.focus?.on ? 0.5 : 0, away ? 0.45 : h.talking ? 0.22 : 0, !on || h.flying ? 0 : away ? 0.3 : h.underwater ? 0.5 : tune || (sim.boss && sim.boss.mode !== 'dormant' && sim.boss.mode !== 'dead') ? 0.25 : 1);
}
