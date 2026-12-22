// The Prologue's unfolding (docs/story.md): the world was flat, and one morning it wasn't.
//  - FLAT: the first street's a drawing, the way the first game was. You go along it, left and right, on a line;
//    you look the way you're going and so do your shots. Whatever's on it is on the line too.
//  - THE FOLD: at the end of the page the wall you've been going along opens, and you turn and look into it.
//  - THE STREET: it comes up out of the ground as you get to it, a section at a time, like a pop-up book: road,
//    houses, what's in the road, and what's been hiding behind it.
//  - THE PROP: a painted street right across the real one. Go round the back of it, take away what holds it up, and
//    down it goes, with you stood where its window comes down.
//  - SHUTTERS: they wind up, slowly, while you stand on their plate. Something's coming up the street behind you, but
//    not while you look at it (src/game/collapse.ts, `shy`).
// Pure: the sim keeps one (Sim.unfold); src/render/unfold.ts draws it.
import type { Box, Vec3 } from './collision';

export const UNFOLD = {
  /** The fold: how long it takes, from the end of the page to your being let go. */
  fold: 3.4,
  /** A section coming up: how long till it's all up (it's there to stand on from the start). */
  rise: 0.95,
  /** The painted street, coming down. */
  fall: 1.15,
  /** A shutter's this fast going back down when you step off its plate (of how fast it goes up). */
  slip: 0.35,
};

/** A stretch of street, z1 (north) to z0: its blocks are in groups `id:...`. It comes up when you're at `at` or past it. */
export interface Section { id: string; z0: number; z1: number; at: number }
export interface ShutterSpec { group: string; plate: Box; time: number }
export interface UnfoldSpec {
  /** The page: from x0 to x1, on the line z = 0. `page`: what shuts you in on it, gone when it folds. */
  flat: { x0: number; x1: number; page: string };
  sections: Section[];
  /** The painted street: up (a group), what holds it up (a breakable one), and down (a group). */
  prop: { up: string; brace: string; down: string };
  shutters: ShutterSpec[];
}
export interface UnfoldState {
  spec: UnfoldSpec;
  mode: 'flat' | 'fold' | 'open';
  /** Since the fold began. */
  t: number;
  /** Which way he's facing on the page (1: along it). */
  face: 1 | -1;
  /** Where he was when it folded. */
  from: { x: number; yaw: number };
  /** Sections up: how long since each began. */
  up: Map<string, number>;
  /** The painted street coming down: how long since (-1: it's up). */
  fall: number;
  /** How far up each shutter is (0..1), and whether someone's on its plate. */
  shutters: { k: number; on: boolean }[];
}
export type UnfoldCue = { what: 'fold' | 'open' | 'section' | 'timber' | 'down' | 'plate' | 'shutter'; at: Vec3; id?: string };

export function createUnfold(spec: UnfoldSpec): UnfoldState {
  return { spec, mode: 'flat', t: 0, face: 1, from: { x: 0, yaw: 0 }, up: new Map(), fall: -1, shutters: spec.shutters.map(() => ({ k: 0, on: false })) };
}

/** Which section a group's in (null: it's always there). */
export const sectionOf = (group: string): string | null => (group.includes(':') ? group.slice(0, group.indexOf(':')) : null);
/** Is what's in this group there yet? */
export function unfolded(u: UnfoldState, group: string): boolean {
  const s = u.spec;
  if (group === s.flat.page) return u.mode === 'flat';
  if (group === s.prop.up || group === s.prop.brace) return u.fall < 0 && u.up.has(sectionOf(group) ?? '');
  if (group === s.prop.down) return u.fall >= UNFOLD.fall;
  const i = s.shutters.findIndex((q) => q.group === group);
  if (i >= 0) return u.shutters[i].k < 1;
  const id = sectionOf(group);
  return id === null || u.up.has(id);
}
/** The section over this z (what waits there, waits for it). */
export const sectionAt = (u: UnfoldState, z: number): Section | null => u.spec.sections.find((q) => z <= q.z0 && z > q.z1) ?? null;

const YAW = (f: 1 | -1) => -f * (Math.PI / 2);
const ease = (k: number) => k * k * (3 - 2 * k);
const within = (b: Box, p: Vec3) => p.x > b.min.x && p.x < b.max.x && p.z > b.min.z && p.z < b.max.z && p.y > b.min.y - 0.1 && p.y < b.max.y;

/** On the page: what you press, as it is there (left and right, whichever stick or keys: up the page is on along it). */
export function flatInput<T extends { moveX: number; moveZ: number }>(u: UnfoldState, input: T): T {
  const x = Math.abs(input.moveX) > 0.15 ? input.moveX : input.moveZ;
  if (Math.abs(x) > 0.15) u.face = x > 0 ? 1 : -1;
  return { ...input, moveX: 0, moveZ: Math.min(1, Math.abs(x) > 0.15 ? Math.abs(x) : 0) };
}

/** A step of it. `you`: moved, on the page and as it folds. */
export function stepUnfold(u: UnfoldState, dt: number, you: { pos: Vec3; yaw: number; pitch: number; grounded: boolean }): { cues: UnfoldCue[]; changed: boolean } {
  const cues: UnfoldCue[] = [], s = u.spec;
  let changed = false;
  if (u.mode === 'flat') {
    you.yaw = YAW(u.face);
    you.pitch = 0;
    you.pos.z = 0;
    if (you.pos.x > s.flat.x1 && you.grounded) {
      u.mode = 'fold';
      u.t = 0;
      u.from = { x: you.pos.x, yaw: you.yaw };
      changed = true;
      cues.push({ what: 'fold', at: { ...you.pos } });
    }
  } else if (u.mode === 'fold') {
    u.t += dt;
    const k = ease(Math.min(1, Math.max(0, (u.t - 0.7) / 1.1)));
    you.yaw = u.from.yaw * (1 - k);
    you.pitch = 0;
    if (u.t >= UNFOLD.fold) {
      u.mode = 'open';
      cues.push({ what: 'open', at: { ...you.pos } });
    }
  }
  // The street comes up as you get to it (the first of it, as the page opens)
  if (u.mode !== 'flat') for (const q of s.sections) {
    const t = u.up.get(q.id);
    if (t !== undefined) { if (t < 9) u.up.set(q.id, t + dt); continue; }
    if (u.mode === 'fold' ? u.t < 1.2 + 0.35 * s.sections.indexOf(q) || q.at < 0 : you.pos.z > q.at) continue;
    u.up.set(q.id, 0);
    changed = true;
    cues.push({ what: 'section', at: { x: 0, y: 0, z: (q.z0 + q.z1) / 2 }, id: q.id });
  }
  if (u.fall >= 0 && u.fall < UNFOLD.fall) {
    u.fall += dt;
    if (u.fall >= UNFOLD.fall) { changed = true; cues.push({ what: 'down', at: { ...you.pos } }); }
  }
  s.shutters.forEach((q, i) => {
    const w = u.shutters[i];
    if (w.k >= 1) return;
    const on = within(q.plate, you.pos);
    if (on !== w.on) { w.on = on; if (on) cues.push({ what: 'plate', at: { ...you.pos } }); }
    w.k = Math.max(0, Math.min(1, w.k + (on ? dt : -dt * UNFOLD.slip) / q.time));
    if (w.k >= 1) { changed = true; cues.push({ what: 'shutter', at: { ...you.pos }, id: q.group }); }
  });
  return { cues, changed };
}

/** Its brace is gone: down it comes. */
export function fellProp(u: UnfoldState): void {
  if (u.fall < 0) u.fall = 0;
}
