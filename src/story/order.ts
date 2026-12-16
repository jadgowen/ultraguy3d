// The story's order (docs/story.md): which mission is which number, and which one the table offers next.
// New missions went in between the old ones (Rivet's walker after NORMAL, and others), so the numbers in
// the briefings are worked out here, not written into the lines: a briefing's "MISSION 7:" is renumbered to
// where its mission is now. A save already past where a new mission goes is still offered it, first.
import type { Line } from './script';
import { type Chapter, MISSIONS } from '../levels/index';

/** A mission's number (1 is VERTEX's), or 0 if it isn't one. */
export const missionNumber = (c: Chapter): number => MISSIONS.findIndex((m) => m.id === c) + 1;

/** How many missions there are. */
export const MISSION_COUNT = MISSIONS.length;

/** These lines with their "MISSION n:" set to `c`'s number. */
export function renumber(lines: readonly Line[], c: Chapter): Line[] {
  const n = missionNumber(c);
  return lines.map((l) => (n ? { ...l, text: l.text.replace(/MISSION \d+:/, `MISSION ${n}:`) } : l));
}

/** The Hauler's table: the next mission (the Depth Works only before RAY: a save past RAY has it on the list). */
export function nextMission(done: readonly string[]): Chapter | null {
  for (const m of MISSIONS) {
    if (m.id === 'mission1' || m.id === 'mission2') continue; // (the workshop's table)
    if (m.id === 'depthworks' && done.includes('mission4')) continue;
    if (!done.includes(m.id)) return m.id;
  }
  return null;
}
