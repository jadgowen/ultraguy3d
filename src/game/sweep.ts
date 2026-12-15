// CULL's sweep (Mission 2): the district deleted behind you, a stretch at a time, on the clock. Each leg of the
// way (its cull groups: a street, and the barricades on it) goes a set time after the one before it; the
// last few seconds it flickers, a warning. Be on it when it goes and you go with it. Back to a checkpoint,
// its leg and every one after it are put back, and the clock starts that leg again.
// Pure: the sim keeps one and does the deleting.

export const SWEEP = {
  /** The last seconds of a leg: it flickers. */
  warn: 6,
  /** Back at a checkpoint: this long more than its leg's time, the first time round. */
  grace: 4,
};

/** One leg of the way: the groups that go, and how long after the leg before (or the start) they go. */
export interface SweepLeg {
  groups: string[];
  time: number;
}

export interface SweepSpec {
  legs: SweepLeg[];
}

export interface SweepState {
  spec: SweepSpec;
  /** The next leg to go (legs.length: all gone, or stopped). */
  i: number;
  /** Seconds till it goes. */
  t: number;
  on: boolean;
  /** Its warning's been given. */
  warned: boolean;
}

export function createSweep(spec: SweepSpec): SweepState {
  return { spec, i: 0, t: spec.legs[0]?.time ?? 0, on: false, warned: false };
}

/** Is it done (every leg gone, or stopped for good)? */
export const sweepDone = (s: SweepState) => s.i >= s.spec.legs.length;

/** The leg going next, if any, and how long it has. */
export function sweepNext(s: SweepState): { leg: SweepLeg; t: number } | null {
  if (!s.on || sweepDone(s)) return null;
  return { leg: s.spec.legs[s.i], t: s.t };
}

/** One step. Returns what happened: a leg started flickering, a leg went. */
export function stepSweep(s: SweepState, dt: number): { warn: SweepLeg | null; gone: SweepLeg | null } {
  const out: { warn: SweepLeg | null; gone: SweepLeg | null } = { warn: null, gone: null };
  if (!s.on || sweepDone(s)) return out;
  s.t -= dt;
  const leg = s.spec.legs[s.i];
  if (!s.warned && s.t <= SWEEP.warn) {
    s.warned = true;
    out.warn = leg;
  }
  if (s.t <= 0) {
    out.gone = leg;
    s.i++;
    s.warned = false;
    if (!sweepDone(s)) s.t += s.spec.legs[s.i].time;
  }
  return out;
}

/** Which leg a group's in (-1: none). */
export const legOf = (s: SweepState, group: string | undefined): number => (group ? s.spec.legs.findIndex((l) => l.groups.includes(group)) : -1);

/**
 * Back to a checkpoint on leg `at` (-1: on none, past them all). Returns the groups to put back: that leg's
 * and every one after it that's gone. The clock starts that leg again (with a little grace).
 */
export function resetSweep(s: SweepState, at: number): string[] {
  if (!s.on) return [];
  const from = at < 0 ? s.spec.legs.length : at;
  const back = s.spec.legs.slice(from, s.i).flatMap((l) => l.groups);
  if (at < 0) {
    s.i = s.spec.legs.length;
    return back;
  }
  s.i = Math.min(s.i, at);
  s.t = s.spec.legs[s.i].time + SWEEP.grace;
  s.warned = false;
  return back;
}
