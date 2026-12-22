// CULL, at the centre of the backface (Mission 9, docs/story.md): the camera itself, come to put you away with the
// rest. It takes its own hall apart round you (src/game/cullArena.ts), and fights you out among the stars, on what's
// left of the floor. Everything it does comes from somewhere: look round you.
//  - 1, THE PANELS. It goes round outside the field, in its armour: six panels round it, and nothing gets through
//    them. It throws them at you, one, then two at once, then three, from any side: walls across the whole field, each
//    with one way through, its strip on the floor. Two doorways from two sides: stand where their strips cross. All
//    six gone, it's got nothing on: hit it, till they come back to it.
//  - 2, THE PICTURES. It deletes itself, and there are six of it, stood all round you. Five are flat: pictures. Step
//    to one side and they're as thin as paper (and they don't turn to look at you). Hit it, the one that's really
//    there, and it's caught. Too slow, and it takes your picture: a flash that burns whatever it can see. Its own
//    pictures are the only things to hide behind. Hit a picture and it goes off in your face.
//  - 3, FULL VIEW. Beaten, it rises: it takes back everything it gave its lieutenants, and it's the whole camera,
//    colossal, over what's left (src/game/cullFull.ts): its frame hunting you, its edges to ride up into its lens;
//    and the last time, in through the lens, and what's inside.
//  - Die, and you come back to where you'd got to in it.
// Pure logic; boss.ts calls in here (types only from there).
import type { Boss, BossContext, BossMode, BossSpawn } from './boss';
import type { Box, Vec3 } from './collision';
import { FIELD_MIDDLE, VOID } from './cullArena';
import { type EchoKind, FULL, type FullState, createFull, enterLens, heartTangible, lensAt, lensStruck, stepFull } from './cullFull';
import { ENEMY_SHOT, type EnemyShot } from './enemies';
import { PANEL, type CutKind, type Panel, stepPanel, throwPanel } from './panels';

export const CULL = {
  hp: 40,
  centreY: 1.8,
  radius: 1.1,
  height: 3.4,
  introTime: 2.6,
  /** THE PANELS: hp it's fought down to in it; how far out from the middle it goes round, how high, how fast. */
  second: 20,
  orbit: { out: 19, up: 4.5, speed: 0.42 },
  /** Seconds between one lot of panels and the next, and between the panels in a lot. */
  rest: 1.5,
  gap: 0.85,
  /** Each round's lots (six panels, its armour): the first round, then the rest. */
  lots: [[1, 2, 3], [2, 2, 2], [3, 3]] as number[][],
  panel: { speed: 12, out: 27, wait: 1.35 },
  /** Its armour gone: open this long, and no more than this off it in one go. */
  bare: 5.2,
  most: 7,
  /** THE PICTURES: how many of it there are, how far off, how long till it takes yours, the flash's warning, how
   *  long it's open after (caught; or spent, from the flash; or, with you burnt, less). */
  pictures: [5, 6, 7],
  near: 7,
  far: 13,
  look: [8, 7, 6.5],
  flashWarn: 1.5,
  flashDamage: 8,
  caught: 5,
  spent: 3.4,
  burnt: 2,
  picture: { half: 1.35, tall: 4.1, thick: 0.16 },
  /** A volley, between: how many, how often, how fast. */
  volley: { wind: 0.6, count: 3, every: 0.22 },
  shotSpeed: 12,
  shotDamage: 4,
  /** A picture hit: it goes off, a ring of these. */
  burst: 7,
  contactDamage: 4,
  dyingTime: 8.5,
};

/** Its hollows (src/game/enemies.ts): machines it deleted, called back as wireframes; no more than this many about. */
export const HOLLOWS = { every: 9, max: 2, distance: 12 };

/** One of it (THE PICTURES). */
export interface Picture {
  /** Its feet, and which way it's thin (the way it faces). */
  at: Vec3;
  axis: 'x' | 'z';
  yaw: number;
  /** The one that's really there. */
  real: boolean;
  gone: boolean;
  box: Box;
}

export interface CullState {
  min: { x: number; z: number };
  max: { x: number; z: number };
  floorY: number;
  act: 1 | 2 | 3;
  /** Come back to here (tried again). */
  resume: 1 | 2 | 3;
  /** Its armour: panels still on it (0..6). */
  plates: number;
  panels: Panel[];
  /** Round it is on, lot of the round, panels left in this lot, seconds to the next one. */
  round: number;
  lot: number;
  left: number;
  nextIn: number;
  /** Where the way through is, this lot (a tile: it won't be taken from under you). */
  refuge: Vec3 | null;
  /** Its way round the field (radians). */
  angle: number;
  pictures: Picture[];
  /** What it had when it was last opened up (`most` off it at a time). */
  openHp: number;
  openFor: number;
  fired: number;
  volleyed: boolean;
  /** Its intro is the cinematic (it culls its hall: the first time you walk in). */
  cinematic: boolean;
  summonIn: number;
  /** It's risen (beaten once: it's transforming, or it's transformed). */
  risen: boolean;
  riseFrom: Vec3 | null;
  full: FullState | null;
  /** Tried again having got in through its lens. */
  inLens: boolean;
}

export type CullCue = 'throw' | 'bare' | 'armour' | 'split' | 'caught' | 'wrong' | 'flashWarn' | 'flash' | 'burnt' | 'sheltered' | 'second' | 'volley' | 'by';

export interface CullOut {
  shots: EnemyShot[];
  /** What it's done, and where. */
  cues: { what: CullCue; at: Vec3 }[];
  /** A panel caught you: this one. A flash burnt you. */
  panelHit: Panel | null;
  burnt: boolean;
  /** The set of pictures changed (they're solid). */
  changed: boolean;
  summon: Vec3[];
  /** Its transformation: the cores start coming in; it unfolds; its eye opens. */
  beat: 'cores' | 'unfold' | 'open' | null;
  /** It's in its final form now (just transformed, or straight back to it). */
  risen: boolean;
  /** Final form: you came into its frame; it captured you. */
  framed: boolean;
  captured: boolean;
  /** Its echoes: one began; bolts or a slam came down (where); one hit you. */
  echo: EchoKind | null;
  strikes: Vec3[];
  echoHurt: { damage: number; at: Vec3 } | null;
  /** In through the lens: its iris caught you; it's closing. */
  iris: boolean;
  irisWarn: boolean;
}

const rand = (lo: number, hi: number, rng: () => number) => lo + (hi - lo) * rng();
function setMode(b: Boss, mode: BossMode): void {
  if (mode !== 'idle') b.last = mode;
  b.mode = mode;
  b.t = 0;
}

export function createCull(spawn: BossSpawn): CullState {
  const pts = spawn.arena.length ? spawn.arena : [spawn.pos];
  const xs = pts.map((p) => p.x), zs = pts.map((p) => p.z);
  return {
    min: { x: Math.min(...xs), z: Math.min(...zs) },
    max: { x: Math.max(...xs), z: Math.max(...zs) },
    floorY: spawn.pos.y,
    act: 1, resume: 1, plates: 6, panels: [], round: 0, lot: 0, left: 0, nextIn: 0, refuge: null, angle: Math.PI, pictures: [],
    openHp: CULL.hp, openFor: 0, fired: 0, volleyed: false, cinematic: false, summonIn: 6, risen: false, riseFrom: null, full: null, inLens: false,
  };
}

export const cullCentre = (b: Boss): Vec3 => ({ x: b.pos.x, y: b.pos.y + CULL.centreY, z: b.pos.z });
/** Open: what you've got hurts it (its armour's gone; it's caught, or spent). */
export const cullOpen = (b: Boss) => b.mode === 'dazed';
/** There to be hit: always, but for when it's nowhere (its armour turns shots; so does its great lens). */
export const cullTangible = (b: Boss) => (b.cull?.full ? b.mode === 'idle' && (b.cull.full.stage !== 'inside' || heartTangible(b.cull.full)) : b.mode === 'idle' || b.mode === 'panels' || b.mode === 'volley' || b.mode === 'dazed' || b.mode === 'pictures' || b.mode === 'flash');
/** Drawn. */
export const cullShown = (b: Boss) => b.mode !== 'dormant' && b.mode !== 'dead' && b.fade > 0.01;

/** The least this act (and this opening) lets it down to. */
export function cullFloor(b: Boss): number {
  const m = b.cull!;
  if (m.full) return 0;
  return Math.max(m.act === 1 ? CULL.second : 0, m.openHp - CULL.most);
}
/** What gets through, now: 'hit', or 'deflected', or nothing's there. Hit among its pictures, it's caught. */
export function cullTakes(b: Boss): boolean {
  if (b.cull!.full) return b.cull!.full.stage === 'inside' && heartTangible(b.cull!.full);
  if (b.mode === 'pictures' || b.mode === 'flash') return true;
  return cullOpen(b) && b.hp > cullFloor(b);
}
/** A hit landed. Among its pictures, that's it found. */
export function cullHit(b: Boss): void {
  const m = b.cull!;
  if (b.mode === 'pictures' || b.mode === 'flash') {
    m.openFor = CULL.caught;
    b.charge = 0;
    m.fired = -1; // (stepCull says so)
    setMode(b, 'dazed');
  } else if (cullOpen(b) && b.hp <= cullFloor(b) && b.hp > 0) b.t = Math.max(b.t, m.openFor - 0.5); // enough: it's away
}

export function cullTouches(b: Boss, box: Box): boolean {
  if (b.cull?.full || !cullTangible(b)) return false;
  const cx = Math.max(box.min.x, Math.min(b.pos.x, box.max.x));
  const cz = Math.max(box.min.z, Math.min(b.pos.z, box.max.z));
  return box.min.y < b.pos.y + CULL.height && box.max.y > b.pos.y && Math.hypot(cx - b.pos.x, cz - b.pos.z) < 0.9;
}

/** Beaten the first time: it rises (the transformation). */
export function cullRise(b: Boss): void {
  const m = b.cull!;
  m.risen = true;
  m.act = 3;
  m.riseFrom = { ...b.pos };
  m.panels = [];
  m.pictures = [];
  b.hp = 0;
  b.charge = 0;
  b.strikes = [];
  setMode(b, 'transform');
}

/** Ridden into, up its edge: a third of it; or, with only a third of it left, in you go. */
export function cullRidden(b: Boss): 'hit' | 'inside' {
  const f = b.cull!.full!;
  b.flash = 0.3;
  if (b.hp <= FULL.lastThird + 0.01) {
    enterLens(f);
    b.cull!.inLens = true;
    return 'inside';
  }
  b.hp = Math.max(FULL.lastThird, Math.round((b.hp - FULL.ride) * 1000) / 1000);
  lensStruck(f);
  return 'hit';
}

/** Into its final form, now. */
function unfold(b: Boss, ctx: BossContext): void {
  const m = b.cull!;
  m.risen = true;
  m.act = 3;
  m.full = createFull(m.floorY, ctx.feet);
  const l = m.full.lens;
  b.pos = { x: l.x, y: l.y - CULL.centreY, z: l.z };
  b.hp = CULL.hp;
  if (m.inLens) b.hp = FULL.lastThird; // (you'd got in: it's one ride back)
  b.fade = 1;
  b.charge = 0;
  setMode(b, 'idle');
}

/** Hit by you: one of its pictures (`at`: where the shot went in). What it does is in the next step's cues. */
export function pictureAt(b: Boss, at: Vec3): Picture | null {
  const g = 0.12;
  return b.cull?.pictures.find((p) => !p.gone && !p.real && at.x > p.box.min.x - g && at.x < p.box.max.x + g && at.y > p.box.min.y - g && at.y < p.box.max.y + g && at.z > p.box.min.z - g && at.z < p.box.max.z + g) ?? null;
}
/** ...it goes off: a ring of shots, out from it. */
export function burstPicture(p: Picture, chest: Vec3): EnemyShot[] {
  p.gone = true;
  const from = { x: p.at.x, y: p.at.y + CULL.centreY, z: p.at.z }, out: EnemyShot[] = [];
  const a0 = Math.atan2(chest.x - from.x, chest.z - from.z);
  for (let i = 0; i < CULL.burst; i++) {
    const a = a0 + (i - (CULL.burst - 1) / 2) * 0.2, flat = Math.hypot(chest.x - from.x, chest.z - from.z) || 1, dy = (chest.y - from.y) / flat, s = CULL.shotSpeed * 0.75;
    out.push({ pos: { ...from }, vel: { x: Math.sin(a) * s, y: dy * s, z: Math.cos(a) * s }, life: ENEMY_SHOT.life, look: 'void', damage: CULL.shotDamage });
  }
  return out;
}

function shot(from: Vec3, chest: Vec3, rng: () => number): EnemyShot {
  const dx = chest.x + (rng() - 0.5) * 0.6 - from.x, dy = chest.y + (rng() - 0.5) * 0.3 - from.y, dz = chest.z + (rng() - 0.5) * 0.6 - from.z;
  const l = Math.hypot(dx, dy, dz) || 1, s = CULL.shotSpeed;
  return { pos: { ...from }, vel: { x: (dx / l) * s, y: (dy / l) * s, z: (dz / l) * s }, life: ENEMY_SHOT.life, look: 'void', damage: CULL.shotDamage };
}

/** Where to have the way through: a tile you can get to, but aren't (always) on. */
function pickRefuge(ctx: BossContext): Vec3 {
  const near = (ctx.spots ?? []).filter((s) => {
    const d = Math.hypot(s.x - ctx.feet.x, s.z - ctx.feet.z);
    return d < 8.6 && Math.abs(s.y - ctx.feet.y) < 2.4;
  });
  if (!near.length) return { ...ctx.feet };
  const off = near.filter((s) => Math.hypot(s.x - ctx.feet.x, s.z - ctx.feet.z) > 3);
  const from = off.length ? off : near;
  return { ...from[Math.floor(ctx.rng() * from.length) % from.length] };
}

/** Throws one across: the first from where you're looking, the next from a side, or from behind you. */
function throwOne(b: Boss, ctx: BossContext, i: number, out: CullOut): void {
  const m = b.cull!, look = ctx.look ?? { x: 0, y: 0, z: -1 };
  const ahead: { axis: 'x' | 'z'; dir: 1 | -1 } = Math.abs(look.x) > Math.abs(look.z) ? { axis: 'x', dir: look.x > 0 ? -1 : 1 } : { axis: 'z', dir: look.z > 0 ? -1 : 1 };
  const side = { axis: ahead.axis === 'x' ? 'z' : 'x', dir: ctx.rng() < 0.5 ? 1 : -1 } as typeof ahead;
  const behind = { axis: ahead.axis, dir: -ahead.dir } as typeof ahead;
  const way = i === 0 ? (m.round === 0 && m.lot === 0 ? ahead : ctx.rng() < 0.5 ? ahead : side) : i === 1 ? (m.panels.some((p) => p.axis === side.axis) ? behind : side) : ctx.rng() < 0.5 ? behind : side;
  const kinds: CutKind[] = i === 2 ? ['hurdle'] : m.round === 0 && m.lot === 0 ? ['door'] : ['door', 'door', 'window', 'hurdle'];
  const kind = kinds[Math.floor(ctx.rng() * kinds.length) % kinds.length];
  const mid = way.axis === 'x' ? FIELD_MIDDLE.x : FIELD_MIDDLE.z, cross = way.axis === 'x' ? FIELD_MIDDLE.z : FIELD_MIDDLE.x;
  const r = m.refuge!;
  m.panels.push(throwPanel({
    axis: way.axis, dir: way.dir, from: mid - way.dir * CULL.panel.out, to: mid + way.dir * CULL.panel.out, speed: CULL.panel.speed + m.round * 0.6,
    u0: cross - CULL.panel.out, u1: cross + CULL.panel.out, floor: r.y, cut: { kind, u: way.axis === 'x' ? r.z : r.x }, wait: CULL.panel.wait,
  }));
  m.plates = Math.max(0, m.plates - 1);
  out.cues.push({ what: 'throw', at: way.axis === 'x' ? { x: mid - way.dir * CULL.panel.out, y: r.y + 3, z: r.z } : { x: r.x, y: r.y + 3, z: mid - way.dir * CULL.panel.out } });
}

/** Its pictures, and it, stood round you. */
function split(b: Boss, ctx: BossContext, out: CullOut): void {
  const m = b.cull!, n = CULL.pictures[Math.min(m.round, CULL.pictures.length - 1)] + 1;
  const P = CULL.picture, real = Math.floor(ctx.rng() * n) % n, a0 = ctx.rng() * Math.PI * 2;
  const spots = [...(ctx.spots ?? [])], used = new Set<Vec3>();
  m.pictures = [];
  for (let i = 0; i < n; i++) {
    const a = a0 + (i / n) * Math.PI * 2, d = rand(CULL.near + 1, CULL.far - 1, ctx.rng);
    const want = { x: ctx.feet.x + Math.sin(a) * d, z: ctx.feet.z + Math.cos(a) * d };
    // On a tile, if there's one about there; if not, over nothing (it hovers: so do they)
    let best: Vec3 | null = null, bd = 5;
    for (const s of spots) {
      const e = Math.hypot(s.x - want.x, s.z - want.z), you = Math.hypot(s.x - ctx.feet.x, s.z - ctx.feet.z);
      if (!used.has(s) && you > CULL.near - 1.5 && e < bd) { bd = e; best = s; }
    }
    if (best) used.add(best);
    const at = best ? { x: best.x, y: best.y, z: best.z } : { x: want.x, y: m.floorY, z: want.z };
    const dx = ctx.feet.x - at.x, dz = ctx.feet.z - at.z, axis = Math.abs(dx) > Math.abs(dz) ? 'x' : 'z';
    const hx = axis === 'x' ? P.thick / 2 : P.half, hz = axis === 'x' ? P.half : P.thick / 2;
    m.pictures.push({
      at, axis, yaw: axis === 'x' ? (dx > 0 ? -Math.PI / 2 : Math.PI / 2) : dz > 0 ? Math.PI : 0, real: i === real, gone: false,
      box: { min: { x: at.x - hx, y: at.y - 0.1, z: at.z - hz }, max: { x: at.x + hx, y: at.y + P.tall, z: at.z + hz } },
    });
  }
  b.pos = { ...m.pictures[real].at };
  b.fade = 1;
  out.changed = true;
  out.cues.push({ what: 'split', at: cullCentre(b) });
}

export function stepCull(b: Boss, dt: number, ctx: BossContext): CullOut {
  const m = b.cull!;
  const out: CullOut = { shots: [], cues: [], panelHit: null, burnt: false, changed: false, summon: [], beat: null, risen: false, framed: false, captured: false, echo: null, strikes: [], echoHurt: null, iris: false, irisWarn: false };
  if (b.mode === 'transform') {
    stepRise(b, dt, ctx, out);
    return out;
  }
  // Its final form
  if (m.full && b.mode !== 'dying' && b.mode !== 'dead') {
    b.fade = 1;
    const fo = stepFull(m.full, dt, {
      feet: ctx.feet, chest: ctx.chest, rng: ctx.rng, riding: !!ctx.riding, grounded: ctx.grounded ?? true,
      clear: (a, c) => !ctx.sight || ctx.sight(a, c).clear, hollows: ctx.hollows ?? 0, half: b.hp <= CULL.hp / 2, tall: ctx.body ? ctx.body.max.y - ctx.body.min.y : 1.7, ghost: !!ctx.ghost, safe: !!ctx.safe,
    });
    const f = m.full, at = f.stage === 'inside' ? f.inside!.heart : f.lens;
    b.pos = { x: at.x, y: at.y - CULL.centreY, z: at.z };
    Object.assign(out, { shots: fo.shots, summon: fo.summon, framed: fo.framed, captured: fo.captured, echo: fo.echo, strikes: fo.strikes, echoHurt: fo.hurt, panelHit: fo.panelHit, iris: fo.iris, irisWarn: fo.irisWarn });
    b.charge = f.stage === 'inside' ? f.inside!.charge : f.capture;
    return out;
  }
  const face = (): void => { b.yaw = Math.atan2(-(ctx.feet.x - b.pos.x), -(ctx.feet.z - b.pos.z)); };
  const cue = (what: CullCue) => out.cues.push({ what, at: cullCentre(b) });
  // Its panels, on their way across
  m.panels = m.panels.filter((p) => {
    const r = stepPanel(p, dt, { feet: ctx.feet, tall: ctx.body ? ctx.body.max.y - ctx.body.min.y : 1.7, ghost: !!ctx.ghost, safe: !!ctx.safe });
    if (r === 'hit') out.panelHit = p;
    if (r === 'by') out.cues.push({ what: 'by', at: { ...ctx.feet } });
    return r !== 'gone';
  });
  /** Round the field, on its way (outside it, over the edge). */
  const circle = (k = 1) => {
    m.angle += CULL.orbit.speed * k * dt * (1 + m.round * 0.2);
    const to = { x: FIELD_MIDDLE.x + Math.sin(m.angle) * CULL.orbit.out, y: m.floorY + CULL.orbit.up + Math.sin(m.angle * 3) * 1.4, z: FIELD_MIDDLE.z + Math.cos(m.angle) * CULL.orbit.out };
    const e = Math.min(1, dt * 3);
    b.pos = { x: b.pos.x + (to.x - b.pos.x) * e, y: b.pos.y + (to.y - b.pos.y) * e, z: b.pos.z + (to.z - b.pos.z) * e };
    face();
  };
  // Its hollows, from its second act
  if (m.act === 2 && (b.mode === 'pictures' || b.mode === 'idle')) {
    m.summonIn -= dt;
    if (m.summonIn <= 0) {
      m.summonIn = HOLLOWS.every;
      if ((ctx.hollows ?? 0) < HOLLOWS.max) {
        const a = ctx.rng() * Math.PI * 2;
        out.summon.push({ x: ctx.feet.x + Math.sin(a) * HOLLOWS.distance, y: ctx.feet.y + 1.2, z: ctx.feet.z + Math.cos(a) * HOLLOWS.distance });
      }
    }
  }

  switch (b.mode) {
    case 'dormant':
    case 'dead':
      break;
    case 'intro': {
      face();
      const len = m.cinematic ? VOID.cine.end : CULL.introTime;
      b.fade = Math.min(1, b.t / 1.2);
      b.introFill = Math.max(0, Math.min(1, (b.t - (len - 3)) / 2.6));
      if (m.cinematic) {
        // It rises over the hall while it takes it apart, and comes down to face you at the end
        const c = VOID.cine, e = (k: number) => { const q = Math.min(1, Math.max(0, k)); return q * q * (3 - 2 * q); };
        b.pos.y = m.floorY + 3.2 * e((b.t - c.rise) / 1.6) * (1 - e((b.t - (c.end - 2.6)) / 1.6));
        b.charge = b.t > c.wallsFrom - 0.4 && b.t < c.dropTo ? 0.35 + 0.25 * Math.sin(b.t * 9) : 0;
      }
      if (b.t < len) break;
      b.charge = 0;
      if (m.resume === 3) {
        // Tried again, after its final form beat you: straight back to that
        unfold(b, ctx);
        out.risen = true;
        break;
      }
      if (m.resume === 2) {
        m.act = 2;
        b.hp = CULL.second;
      }
      m.plates = m.act === 1 ? 6 : 0;
      m.angle = Math.atan2(b.pos.x - FIELD_MIDDLE.x, b.pos.z - FIELD_MIDDLE.z) || Math.PI;
      cue('armour');
      setMode(b, 'idle');
      break;
    }
    case 'idle': {
      // Out round the edge of it, a volley; then what's next
      circle();
      b.fade = Math.min(1, b.fade + dt * 4);
      const V = CULL.volley, from = 0.5;
      b.charge = b.t < from + V.wind ? Math.max(0, (b.t - from) / V.wind) : 0;
      if (b.t >= from && !m.volleyed) { m.volleyed = true; cue('volley'); }
      if (m.fired < V.count && b.t >= from + V.wind + m.fired * V.every) {
        out.shots.push(shot(cullCentre(b), ctx.chest, ctx.rng));
        m.fired++;
      }
      if (b.t < CULL.rest + (m.fired < V.count ? 1 : 0)) break;
      m.fired = 0;
      m.volleyed = false;
      if (m.act === 1) {
        const lots = CULL.lots[Math.min(m.round, CULL.lots.length - 1)];
        m.left = lots[m.lot];
        m.nextIn = 0;
        m.refuge = pickRefuge(ctx);
        setMode(b, 'panels');
      } else {
        // One panel, to get you moving, and then there's six of it
        b.fade = 0;
        m.refuge = null;
        setMode(b, 'warpOut');
      }
      break;
    }
    case 'panels': {
      // One after another, each a piece of its armour
      circle(0.6);
      const lots = CULL.lots[Math.min(m.round, CULL.lots.length - 1)], n = lots[m.lot];
      m.nextIn -= dt;
      if (m.left > 0 && m.nextIn <= 0) {
        throwOne(b, ctx, n - m.left, out);
        m.left--;
        m.nextIn = CULL.gap;
      }
      if (m.left > 0 || m.panels.length) break;
      m.refuge = null;
      m.lot++;
      if (m.lot >= lots.length) {
        // Nothing left on it
        m.lot = 0;
        m.openHp = b.hp;
        m.openFor = CULL.bare;
        m.fired = 0;
        cue('bare');
        setMode(b, 'dazed');
      } else setMode(b, 'idle');
      break;
    }
    case 'warpOut':
      // Gone; and then it's everywhere
      b.fade = 0;
      if (b.t < 0.9) break;
      m.openHp = b.hp;
      split(b, ctx, out);
      setMode(b, 'pictures');
      break;
    case 'pictures': {
      // The one that's there turns to keep you in its lens; the rest are only pictures of it doing it
      face();
      b.charge = 0.15 + 0.1 * Math.sin(b.t * 5);
      if (b.t >= CULL.look[Math.min(m.round, CULL.look.length - 1)]) {
        cue('flashWarn');
        setMode(b, 'flash');
      }
      break;
    }
    case 'flash': {
      face();
      b.charge = Math.min(1, b.t / CULL.flashWarn);
      if (b.t < CULL.flashWarn) break;
      cue('flash');
      const seen = !ctx.sight || ctx.sight(cullCentre(b), ctx.chest).clear;
      if (seen && !ctx.safe) {
        out.burnt = true;
        cue('burnt');
      } else cue('sheltered');
      m.openFor = seen ? CULL.burnt : CULL.spent;
      m.fired = 0;
      b.charge = 0;
      m.pictures = [];
      out.changed = true;
      setMode(b, 'dazed');
      break;
    }
    case 'dazed': {
      // Open: it hangs there, near enough to hit
      if (m.fired === -1) {
        m.fired = 0;
        m.pictures = [];
        out.changed = true;
        cue('caught');
      }
      b.fade = 1;
      b.yaw += dt * 0.6;
      if (m.act === 1) {
        // (in over the field's edge)
        const dx = FIELD_MIDDLE.x + Math.sin(m.angle) * 12 - b.pos.x, dz = FIELD_MIDDLE.z + Math.cos(m.angle) * 12 - b.pos.z, dy = m.floorY + 1.2 - b.pos.y, e = Math.min(1, dt * 2.2);
        b.pos = { x: b.pos.x + dx * e, y: b.pos.y + dy * e, z: b.pos.z + dz * e };
      }
      if (m.act === 1 && b.hp <= CULL.second) {
        // Half of it: that's enough of that
        m.act = 2;
        m.round = 0;
        m.lot = 0;
        m.openHp = b.hp;
        cue('second');
        b.t = 0;
        setMode(b, 'warpOut');
        break;
      }
      if (b.t < m.openFor) break;
      m.round++;
      if (m.act === 1) {
        m.plates = 6;
        cue('armour');
      }
      setMode(b, 'idle');
      break;
    }
    case 'dying':
      b.fade = 1;
      b.charge = 0;
      m.panels = [];
      if (b.t >= CULL.dyingTime) setMode(b, 'dead');
      break;
    default:
      setMode(b, 'idle');
  }
  return out;
}

/** The transformation: it glitches; rises to where its lens will be; its lieutenants' cores fly in (and its
 *  health fills back up); it unfolds; its eye opens. Then it's FULL VIEW. */
function stepRise(b: Boss, dt: number, ctx: BossContext, out: CullOut): void {
  const m = b.cull!, R = FULL.rise, t = b.t;
  const e = (k: number) => {
    const c = Math.min(1, Math.max(0, k));
    return c * c * (3 - 2 * c);
  };
  const crossed = (at: number) => t >= at && t - dt < at;
  b.fade = 1;
  b.yaw = Math.atan2(-(ctx.feet.x - b.pos.x), -(ctx.feet.z - b.pos.z));
  if (t <= dt * 1.5) out.changed = true; // (its pictures are gone)
  const from = m.riseFrom ?? b.pos;
  const to = lensAt(m.floorY);
  const k = e((t - R.up) / (R.cores - R.up));
  b.pos = { x: from.x + (to.x - from.x) * k, y: from.y + (to.y - CULL.centreY - from.y) * k, z: from.z + (to.z - from.z) * k };
  // It glitches: flickering charge, worse and worse till it opens
  b.charge = t < R.open ? 0.4 + 0.4 * Math.abs(Math.sin(t * (6 + t * 2))) : Math.max(0, 1 - (t - R.open));
  // Its health, filling back up as the cores come in
  b.hp = CULL.hp * e((t - R.cores) / (R.coresIn - R.cores));
  if (crossed(R.cores)) out.beat = 'cores';
  if (crossed(R.unfold)) out.beat = 'unfold';
  if (crossed(R.open)) out.beat = 'open';
  if (t >= R.time) {
    unfold(b, ctx);
    out.risen = true;
  }
}

/** The field's floor, as a panel sees it. */
export const panelReach = PANEL.height;
