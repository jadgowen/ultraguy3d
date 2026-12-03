// What the HUD's ability slots show (Overwatch-style, bottom right): for each of his actions, whether
// it's ready, how far back it is if not (the sweep fills back up), seconds left, and a charge (the
// Ultra Blaster's, the Edge Blade's lunge). Pure: the sim's state in, what to draw out.
import { BLADE, type BladeState } from './blade';
import { CHARGE } from './shots';
import { LINE } from './line';

export type AbilityId = 'blaster' | 'blade' | 'line' | 'dash';

export interface AbilityView {
  id: AbilityId;
  ready: boolean;
  /** How far back to ready, 0..1 (1: ready). */
  fill: number;
  /** Seconds left to wait, or null when there's no count worth showing. */
  wait: number | null;
  /** A charge building, 0..1 (0: none). */
  charge: number;
  /** The Ultra Blaster's charge level (0, 1, 2), for its colour. */
  level: number;
}

export interface AbilityState {
  tools: ReadonlySet<string>;
  /** The weapon in hand: only the Ultra Blaster charges. */
  equipped: string;
  charge: number;
  chargeLevel: number;
  blade: BladeState;
  lineWait: number;
  /** On the Ray Line right now. */
  lining: boolean;
  dashUsed: boolean;
  grounded: boolean;
}

/** Charging shows from this much held (a tap is just a shot). */
const SHOWS = 0.15;

export function abilityViews(s: AbilityState): AbilityView[] {
  const out: AbilityView[] = [];
  const buster = s.equipped === 'buster';
  out.push({
    id: 'blaster',
    ready: true,
    fill: 1,
    wait: null,
    charge: buster && s.charge >= SHOWS ? Math.min(1, s.charge / CHARGE.full) : 0,
    level: buster ? s.chargeLevel : 0,
  });
  if (s.tools.has('edgeBlade')) {
    const b = s.blade;
    // A lunge rests a little longer than a string of cuts
    const full = b.cool > BLADE.cooldown ? BLADE.cooldown + BLADE.lungeTime : BLADE.cooldown;
    out.push({
      id: 'blade',
      ready: b.cool === 0,
      fill: b.cool > 0 ? 1 - b.cool / full : 1,
      wait: b.cool > 0 ? b.cool : null,
      charge: b.cool === 0 && b.held > 0.12 ? Math.min(1, b.held / BLADE.chargeTime) : 0,
      level: 0,
    });
  }
  if (s.tools.has('rayLine')) {
    out.push({
      id: 'line',
      ready: !s.lining && s.lineWait === 0,
      fill: s.lining ? 0 : 1 - s.lineWait / LINE.cooldown,
      wait: null, // (a third of a second: no count)
      charge: 0,
      level: 0,
    });
  }
  if (s.tools.has('clipDash')) {
    // Once a jump: back when you land
    const spent = s.dashUsed && !s.grounded;
    out.push({ id: 'dash', ready: !spent, fill: spent ? 0 : 1, wait: null, charge: 0, level: 0 });
  }
  return out;
}
