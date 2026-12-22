// Turning rooms (Mission 6, NORMAL's fortress): hollow cubes that turn a quarter turn about a level axis
// (east-west, X, or north-south, Z). The fortress's rooms have gravity pads: walk into a pad on a wall and
// that wall's the floor, quickly, the room tipping round where you stand (you keep facing the way you were
// going, on across what was the wall). NORMAL's hall turns when you shoot one of its switches. A quarter turn of an axis-aligned
// box about the cube's middle is another axis-aligned box, so the room's walls really do become its floor
// and the usual collision just works on the turned boxes. Whoever's inside is carried round with it, then
// drops onto whatever is the floor now. Pure: the sim keeps the rooms, the renderer turns their meshes.
import type { Box, Vec3 } from './collision';

export type TurnAxis = 'x' | 'z';
export type TurnDir = 1 | -1;

export const TURN = {
  /** Seconds a quarter turn takes (a switch's, or NORMAL's). */
  time: 1.1,
  /** Seconds a gravity pad's takes, and how long after one before another. */
  padTime: 0.45,
  padCool: 0.25,
  /** How close to a pad you have to be pushing (m). */
  padReach: 0.15,
  /** Where a pad sets you down: this far off what was the floor (and is a wall now). */
  padClear: 0.45,
  /** After one, a room won't turn again for this long. */
  cool: 0.6,
  /** A switch is a target this big. */
  switchRadius: 0.7,
};

/** A turning room: a cube, `half` metres from its middle to the inside of each face (or a long one: `size`). */
export interface RoomSpec {
  id: string;
  centre: Vec3;
  half: number;
  /** Not a cube: this far from its middle to the inside of each face, as it's built. */
  size?: Vec3;
  /** Once this story trigger has fired (you've gone out of its exit), it stays as it is. */
  solvedBy?: string;
}

/** A switch on a room's wall: shoot it and the room turns `dir` quarter turns about `axis`. */
export interface SwitchSpec {
  room: string;
  /** Its middle, on the inside of the wall. */
  pos: Vec3;
  /** Which way it faces (into the room). */
  normal: Vec3;
  axis: TurnAxis;
  dir: TurnDir;
}

/**
 * A gravity pad: a panel on the inside of a room's face. While its face is a wall, walk into it and the
 * room turns so that face is the floor.
 */
export interface PadSpec {
  room: string;
  /** The panel: a thin box on the inside of the face (world space, as the room's built). */
  box: Box;
  /** Which way it faces (into the room). */
  normal: Vec3;
}

/** The turn that brings a face facing `normal` (into the room) down to be the floor. */
export function padTurn(normal: Vec3): Turn {
  const axis: TurnAxis = Math.abs(normal.x) > 0.5 ? 'z' : 'x';
  const up = quarterDir(normal, axis, 1);
  return { axis, dir: up.y > 0.5 ? 1 : -1 };
}

/**
 * Where a pad's turn puts the pivot, so the room tips round you: `from` is where you stand now, `to` where
 * you'll stand on the pad's face (in the room as it is now). Turning about the pivot takes `to` to `from`.
 */
export function padPivot(from: Vec3, to: Vec3, t: Turn): Vec3 {
  const s = t.dir as number; // sin of the quarter turn (its cos is 0)
  // In the plane across the axis: (u, v) is (y, z) about X, (x, y) about Z (as rotatePoint)
  const uv = (p: Vec3): [number, number] => (t.axis === 'x' ? [p.y, p.z] : [p.x, p.y]);
  const [fu, fv] = uv(from), [tu, tv] = uv(to);
  // w = from - R(to); pivot = (I - R)^-1 w
  const wu = fu - (-s * tv), wv = fv - s * tu;
  const pu = (wu - s * wv) / 2, pv = (s * wu + wv) / 2;
  return t.axis === 'x' ? { x: from.x, y: pu, z: pv } : { x: pu, y: pv, z: from.z };
}

/** The group of a block that shuts a turning room's door once a fight's on in it (hidden till then). */
export const SEAL = 'seal';

const round = (v: number) => Math.round(v * 1000) / 1000;

/** `p` turned `angle` radians about the line through `c` along `axis` (right-handed, like three.js). */
export function rotatePoint(p: Vec3, c: Vec3, axis: TurnAxis, angle: number): Vec3 {
  const cos = Math.cos(angle), sin = Math.sin(angle);
  if (axis === 'x') {
    const dy = p.y - c.y, dz = p.z - c.z;
    return { x: p.x, y: c.y + dy * cos - dz * sin, z: c.z + dy * sin + dz * cos };
  }
  const dx = p.x - c.x, dy = p.y - c.y;
  return { x: c.x + dx * cos - dy * sin, y: c.y + dx * sin + dy * cos, z: p.z };
}

/** A quarter turn of a point, snapped (no float creep after many turns). */
export function quarterPoint(p: Vec3, c: Vec3, axis: TurnAxis, dir: TurnDir): Vec3 {
  const q = rotatePoint(p, c, axis, (dir * Math.PI) / 2);
  return { x: round(q.x), y: round(q.y), z: round(q.z) };
}

/** A direction (no centre) after a quarter turn. */
export function quarterDir(v: Vec3, axis: TurnAxis, dir: TurnDir): Vec3 {
  return quarterPoint(v, { x: 0, y: 0, z: 0 }, axis, dir);
}

/** A box after a quarter turn: still axis-aligned. */
export function quarterBox(b: Box, c: Vec3, axis: TurnAxis, dir: TurnDir): Box {
  const a = quarterPoint(b.min, c, axis, dir), z = quarterPoint(b.max, c, axis, dir);
  return {
    min: { x: Math.min(a.x, z.x), y: Math.min(a.y, z.y), z: Math.min(a.z, z.z) },
    max: { x: Math.max(a.x, z.x), y: Math.max(a.y, z.y), z: Math.max(a.z, z.z) },
  };
}

/** Is `p` inside the room (its hollow)? */
export function insideRoom(r: RoomSpec, p: Vec3, margin = 0): boolean {
  const h = r.half + margin;
  return Math.abs(p.x - r.centre.x) < h && Math.abs(p.y - r.centre.y) < h && Math.abs(p.z - r.centre.z) < h;
}

/** ...as it is now, whichever way it's turned, whatever its shape. */
export function inRoomNow(r: RoomState, p: Vec3, margin = 0): boolean {
  const c = r.spec.centre, h = r.size;
  return Math.abs(p.x - c.x) < h.x + margin && Math.abs(p.y - c.y) < h.y + margin && Math.abs(p.z - c.z) < h.z + margin;
}

/** The turns that make each of these faces the floor, one after another (each face named as the room's built). */
export function turnsTo(normals: Vec3[]): Turn[] {
  const out: Turn[] = [];
  for (const n of normals) out.push(padTurn(out.reduce((v, t) => quarterDir(v, t.axis, t.dir), n)));
  return out;
}

/** Eased progress through a turn (0..1): slow off, slow in. */
export const turnEase = (k: number) => {
  const t = Math.max(0, Math.min(1, k));
  return t * t * (3 - 2 * t);
};

export interface Turn {
  axis: TurnAxis;
  dir: TurnDir;
}

export interface PadState {
  spec: PadSpec;
  box: Box;
  normal: Vec3;
}

export interface SwitchState {
  spec: SwitchSpec;
  pos: Vec3;
  normal: Vec3;
}

/** A room as the sim keeps it: its boxes (turned in place), its switches, the turns so far. */
export interface RoomState {
  spec: RoomSpec;
  /** From its middle to the inside of each face, as it's turned now. */
  size: Vec3;
  /** The room's own boxes (the level's, which this room owns and turns). */
  boxes: Box[];
  /** How they started (for a fresh go after a death). */
  start: Box[];
  switches: SwitchState[];
  pads: PadState[];
  /** Every turn so far, in order (the renderer replays them). */
  turns: Turn[];
  /**
   * The turn going on now, how far through it (seconds) and how long it takes. A pad's turns the room's
   * meshes about `pivot` (round you); the boxes always turn about the room's middle, at the end.
   */
  turning: (Turn & { t: number; time: number; pivot?: Vec3 }) | null;
  cool: number;
}

const sizeOf = (s: RoomSpec): Vec3 => ({ ...(s.size ?? { x: s.half, y: s.half, z: s.half }) });
const copyBox = (b: Box): Box => ({ min: { ...b.min }, max: { ...b.max } });

export function createRoom(spec: RoomSpec, boxes: Box[], switches: SwitchSpec[], pads: PadSpec[] = []): RoomState {
  return {
    spec,
    size: sizeOf(spec),
    boxes,
    start: boxes.map((b) => ({ min: { ...b.min }, max: { ...b.max } })),
    switches: switches.filter((s) => s.room === spec.id).map((s) => ({ spec: s, pos: { ...s.pos }, normal: { ...s.normal } })),
    pads: pads.filter((p) => p.room === spec.id).map((p) => ({ spec: p, box: copyBox(p.box), normal: { ...p.normal } })),
    turns: [],
    turning: null,
    cool: 0,
  };
}

/** Starts a quarter turn (unless it's already turning, or only just has). */
export function startTurn(r: RoomState, axis: TurnAxis, dir: TurnDir, time = TURN.time, pivot?: Vec3): boolean {
  if (r.turning || r.cool > 0) return false;
  r.turning = { axis, dir, t: 0, time, ...(pivot ? { pivot } : {}) };
  return true;
}

/** Finishes a turn: its boxes and switches where the turn leaves them. */
export function applyTurn(r: RoomState, t: Turn): void {
  const c = r.spec.centre;
  for (const b of r.boxes) {
    const q = quarterBox(b, c, t.axis, t.dir);
    b.min = q.min;
    b.max = q.max;
  }
  for (const s of r.switches) {
    s.pos = quarterPoint(s.pos, c, t.axis, t.dir);
    s.normal = quarterDir(s.normal, t.axis, t.dir);
  }
  for (const p of r.pads) {
    p.box = quarterBox(p.box, c, t.axis, t.dir);
    p.normal = quarterDir(p.normal, t.axis, t.dir);
  }
  const z = r.size;
  r.size = t.axis === 'x' ? { x: z.x, y: z.z, z: z.y } : { x: z.y, y: z.x, z: z.z };
  r.turns.push({ axis: t.axis, dir: t.dir });
}

/** Back as it started. */
export function resetRoom(r: RoomState): void {
  r.boxes.forEach((b, i) => {
    b.min = { ...r.start[i].min };
    b.max = { ...r.start[i].max };
  });
  for (const s of r.switches) {
    s.pos = { ...s.spec.pos };
    s.normal = { ...s.spec.normal };
  }
  for (const p of r.pads) {
    p.box = copyBox(p.spec.box);
    p.normal = { ...p.spec.normal };
  }
  r.size = sizeOf(r.spec);
  r.turns = [];
  r.turning = null;
  r.cool = 0;
}

/**
 * The boxes of a hollow cube room's shell, `t` thick, with holes. Each hole is a box (in world space) cut
 * out of whichever face it overlaps; a face can have one hole. Floor and ceiling span the whole cube; the
 * walls fit between them, east and west across the full depth, north and south between those.
 */
export function shellBoxes(c: Vec3, half: number | Vec3, t: number, holes: Box[] = []): Box[] {
  const h = typeof half === 'number' ? { x: half, y: half, z: half } : half, o = { x: h.x + t, y: h.y + t, z: h.z + t };
  const faces: Box[] = [
    box(c.x - o.x, c.y - o.y, c.z - o.z, c.x + o.x, c.y - h.y, c.z + o.z), // floor
    box(c.x - o.x, c.y + h.y, c.z - o.z, c.x + o.x, c.y + o.y, c.z + o.z), // ceiling
    box(c.x - o.x, c.y - h.y, c.z - o.z, c.x - h.x, c.y + h.y, c.z + o.z), // west
    box(c.x + h.x, c.y - h.y, c.z - o.z, c.x + o.x, c.y + h.y, c.z + o.z), // east
    box(c.x - h.x, c.y - h.y, c.z - o.z, c.x + h.x, c.y + h.y, c.z - h.z), // north
    box(c.x - h.x, c.y - h.y, c.z + h.z, c.x + h.x, c.y + h.y, c.z + o.z), // south
  ];
  const out: Box[] = [];
  for (const f of faces) {
    const hole = holes.find((k) => overlaps(f, k));
    if (!hole) out.push(f);
    else out.push(...subtract(f, hole));
  }
  return out;
}

function box(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number): Box {
  return { min: { x: x0, y: y0, z: z0 }, max: { x: x1, y: y1, z: z1 } };
}

function overlaps(a: Box, b: Box): boolean {
  return a.min.x < b.max.x && a.max.x > b.min.x && a.min.y < b.max.y && a.max.y > b.min.y && a.min.z < b.max.z && a.max.z > b.min.z;
}

/** A box with another cut out of it: up to six boxes around the hole (fewer where the hole reaches an edge). */
export function subtract(f: Box, k: Box): Box[] {
  const out: Box[] = [];
  const lo = { x: Math.max(f.min.x, k.min.x), y: Math.max(f.min.y, k.min.y), z: Math.max(f.min.z, k.min.z) };
  const hi = { x: Math.min(f.max.x, k.max.x), y: Math.min(f.max.y, k.max.y), z: Math.min(f.max.z, k.max.z) };
  // Slices along x, then y, then z
  if (f.min.x < lo.x) out.push(box(f.min.x, f.min.y, f.min.z, lo.x, f.max.y, f.max.z));
  if (hi.x < f.max.x) out.push(box(hi.x, f.min.y, f.min.z, f.max.x, f.max.y, f.max.z));
  if (f.min.y < lo.y) out.push(box(lo.x, f.min.y, f.min.z, hi.x, lo.y, f.max.z));
  if (hi.y < f.max.y) out.push(box(lo.x, hi.y, f.min.z, hi.x, f.max.y, f.max.z));
  if (f.min.z < lo.z) out.push(box(lo.x, lo.y, f.min.z, hi.x, hi.y, lo.z));
  if (hi.z < f.max.z) out.push(box(lo.x, lo.y, hi.z, hi.x, hi.y, f.max.z));
  return out;
}

/** Where a hole has to start so that these turns, in order, bring it to `target`. */
export function holeBefore(target: Box, c: Vec3, turns: Turn[]): Box {
  let b = target;
  for (let i = turns.length - 1; i >= 0; i--) b = quarterBox(b, c, turns[i].axis, (-turns[i].dir) as TurnDir);
  return b;
}
