// What the HUD's ability slots show (Overwatch-style, bottom right): for each of his actions, whether
// it's ready, how far back it is if not (the sweep fills back up), seconds left, and a meter (the blaster's
// heat, the Edge Blade's lunge). Pure: the sim's state in, what to draw out.
import { BLADE, type BladeState } from './blade';
import { LINE } from './line';
import { WALKER } from './walker';

export type AbilityId = 'blaster' | 'blast' | 'blade' | 'line' | 'dash' | 'rockets' | 'stomp';

export interface AbilityView {
  id: AbilityId;
  ready: boolean;
  /** How far back to ready, 0..1 (1: ready). */
  fill: number;
  /** Seconds left to wait, or null when there's no count worth showing. */
  wait: number | null;
  /** A meter, 0..1 (0: none): the blaster's heat, the lunge's charge. */
  charge: number;
  /** For the meter's colour: the blaster's heat, 0 cool, 1 hot, 2 overheated. */
  level: number;
}

export interface AbilityState {
  tools: ReadonlySet<string>;
  /** The weapon in hand: the heat shows while it's the Ultra Gun. */
  equipped: string;
  heat: number;
  overheated: boolean;
  /** The Ultra Blast: seconds till it's back, out of how long. */
  blastWait: number;
  blastCooldown: number;
  blade: BladeState;
  lineWait: number;
  /** On the Ray Line right now. */
  lining: boolean;
  dashUsed: boolean;
  grounded: boolean;
  /** In Rivet's walker: its rockets' reload (and how many of a salvo are still to go), its stomp's. */
  walker?: { rockets: number; salvo: number; stomp: number } | null;
}

/** The heat meter shows from this warm. */
const SHOWS = 0.05;
/** And it's hot from here (the meter goes orange). */
const HOT = 0.7;

export function abilityViews(s: AbilityState): AbilityView[] {
  const out: AbilityView[] = [];
  const buster = s.equipped === 'buster';
  if (s.walker) {
    // In the walker: its cannons, its big gun, the rockets, the stomp (the suit's own tools are in the hangar)
    const w = s.walker, R = WALKER.rockets.reload, S = WALKER.stomp.reload;
    const firing = w.salvo > 0;
    return [
      { id: 'blaster', ready: true, fill: 1, wait: null, charge: 0, level: 0 },
      { id: 'blast', ready: s.blastWait === 0, fill: s.blastWait > 0 ? 1 - s.blastWait / s.blastCooldown : 1, wait: s.blastWait > 0 ? s.blastWait : null, charge: 0, level: 0 },
      { id: 'rockets', ready: w.rockets === 0 && !firing, fill: firing ? 0 : w.rockets > 0 ? 1 - w.rockets / R : 1, wait: w.rockets > 0 && !firing ? w.rockets : null, charge: 0, level: 0 },
      { id: 'stomp', ready: w.stomp === 0, fill: w.stomp > 0 ? 1 - w.stomp / S : 1, wait: w.stomp > 0 ? w.stomp : null, charge: 0, level: 0 },
    ];
  }
  // The blaster: its heat as the meter; overheated, it's out (the sweep fills back as it vents)
  out.push({
    id: 'blaster',
    ready: !s.overheated,
    fill: s.overheated ? 1 - s.heat : 1,
    wait: null,
    charge: buster && (s.heat >= SHOWS || s.overheated) ? Math.min(1, s.heat) : 0,
    level: s.overheated ? 2 : s.heat >= HOT ? 1 : 0,
  });
  out.push({
    id: 'blast',
    ready: s.blastWait === 0,
    fill: s.blastWait > 0 ? 1 - s.blastWait / s.blastCooldown : 1,
    wait: s.blastWait > 0 ? s.blastWait : null,
    charge: 0,
    level: 0,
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
