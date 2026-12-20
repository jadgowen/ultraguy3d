// CULL, at the centre of the backface (Mission 9, docs/story.md). It exists only where you aren't looking.
//  - Stalking, it circles to wherever is behind you. Look straight at it (for a moment: a glance past it
//    doesn't count) and it's gone: it fades, and comes back behind you again.
//  - Pip, over your shoulder, watches your back. While CULL is there and you're NOT looking at it, Pip
//    locks on: its beeps quicken as the lock fills. Full, and Pip throws its net: CULL is pulled into the
//    world, held, solid, and it can be seen. Turn round and hit it, till it tears free. Pip needs a moment
//    to get its net back after that.
//  - So the skill is nerve: keep your eyes off it while Pip locks on (it shoots at you from back there,
//    and it comes for you), then turn fast.
//  - To shoot, it has to be somewhere: while it fires (a volley) it stays put and solid, looked at or not.
//    Hit it then too, or send its shots back with the Edge Blade.
//  - From half health it also comes for you from behind. It stops right behind you to strike: if Pip's
//    net is ready, it's caught there and then. If not, it winds up: turn and hit it, and it's caught
//    anyway (dazed). Netted from half health, it lashes out once, a ring of shots: keep your distance.
//  - Near the end it only comes for you.
//  - It doesn't keep to your level: each time it comes back it picks a height, from your level up to nearly
//    straight over your head (higher, and more often, as it weakens). Pip locks on and nets it up there just
//    the same, so you have to look up to hit it; up there it fires down at you, its lash rains down on where
//    you stand, and its lunges are dives.
//  - From half health it calls up its hollows too (src/game/enemies.ts): machines it deleted, back as
//    wireframes, that only move while you aren't looking at them. So while you keep your eyes off CULL for
//    Pip, they come; turn to watch them, and CULL's in front of you.
//  - Beaten, it doesn't fall: it rises, pulls in its lieutenants' cores (its health fills back up) and
//    unfolds into its final form, FULL VIEW (src/game/cullFull.ts). Die against that, and you come back to it.
//  - The first time you walk into its hall, its intro is a cinematic: it rises and culls the hall around you
//    (src/game/cullArena.ts does the hall). Its arena from then on is the floor that's left, floating.
// Pure logic; boss.ts calls in here (types only from there).
import type { Boss, BossContext, BossMode, BossSpawn } from './boss';
import type { Box, Vec3 } from './collision';
import { VOID } from './cullArena';
import { type EchoKind, FULL, type FullState, STARE, createFull, lensAt, lensStruck, startStare, stepFull } from './cullFull';
import { ENEMY_SHOT, type EnemyShot } from './enemies';

export const CULL = {
  hp: 40,
  centreY: 1.8,
  radius: 1.1,
  height: 3.4,
  introTime: 3.4,
  /** Looked at: within this angle (radians, about 19°) of where you look, with nothing in the way... */
  lookCone: 0.34,
  /** ...for this long (a sweep of the view past it doesn't count). */
  seenTime: 0.14,
  /** Stalking: how far from you, and how fast round you (m/s). */
  stalkRadius: [8.5, 7],
  stalkSpeed: [5, 7],
  /** Seen: it fades out this fast... */
  goneTime: 0.3,
  /** ...is nowhere this long, then fades back in behind you. */
  awayTime: [0.7, 0.5],
  backTime: 0.35,
  /** Stalking this long before it does something. */
  idleTime: [1.8, 1.2],
  /** A volley: winds up, then fires; holds still a moment after. */
  volleyWind: [0.8, 0.6],
  volleyCount: [3, 5],
  volleyEvery: [0.24, 0.17],
  after: 0.5,
  shotSpeed: 11,
  shotDamage: 4,
  /** Coming for you: how fast, how long it winds up behind you, how far the strike reaches. */
  lungeSpeed: [9, 12],
  windup: [0.75, 0.6],
  reach: 2.6,
  strikeDamage: 7,
  /** Caught mid-strike: dazed and open this long. */
  dazedTime: 2.8,
  /** Pip's lock: seconds of watching it (unseen by you) to fill, how far Pip can lock, how fast it drains. */
  lockTime: [2.2, 1.6],
  lockRange: 15,
  lockDrain: 0.5,
  /** Netted: held this long; then Pip needs this long to get its net back. */
  netTime: [4.2, 3.6],
  netCooldown: [2.2, 1.8],
  /** Netted from half health: it lashes out once, this far in, after this long a warning. */
  lashAt: 1.8,
  lashWarn: 0.7,
  lashCount: 10,
  /** Where it comes back: how high over you (radians up from your level, behind you), and how likely it
   *  is to come back high at all, before and from half health. */
  perches: [0.62, 1.18],
  highChance: [0.4, 0.6],
  /** At or under this, it only comes for you. */
  lastPhase: 12,
  contactDamage: 4,
  dyingTime: 4.5,
  /** Pip's beeps while it's solid behind you: how often (urgent: winding up). */
  beepEvery: [0.4, 0.16],
  /** Pip's beeps while it locks on: how often, empty to full. */
  lockBeep: [0.45, 0.1],
};

export interface CullState {
  min: { x: number; z: number };
  max: { x: number; z: number };
  floorY: number;
  /** Looked at right now. */
  looked: boolean;
  /** How long it's been looked at (it goes once that's long enough). */
  seen: number;
  fired: number;
  /** What it did last (it takes turns, from half health). */
  lastAttack: 'volley' | 'lunge';
  /** It was hit mid-strike (the sim reports it). */
  caught: boolean;
  /** Seconds to Pip's next beep. */
  beep: number;
  /** 0..1: Pip's lock on it. */
  lock: number;
  /** Seconds till Pip's net is back. */
  cooldown: number;
  /** Netted, it lashed out already. */
  lashed: boolean;
  /** Its intro is the cinematic (it culls its hall: the first time you walk in). */
  cinematic: boolean;
  /** How high it is round you this time (radians up from your level: 0 is level with you, behind). */
  elev: number;
  /** Seconds till it calls up its next hollow (from half health). */
  summonIn: number;
  /** It's risen (beaten once: it's transforming, or it's transformed). */
  risen: boolean;
  /** Where it rose from. */
  riseFrom: Vec3 | null;
  /** Its final form (once it's unfolded). */
  full: FullState | null;
  /** Tried again after dying against its final form: straight to that, after its intro. */
  skipToFull: boolean;
}

export interface CullOut {
  shots: EnemyShot[];
  /** It was looked at, and went. */
  gone: boolean;
  /** It's back (behind you). */
  back: boolean;
  /** It started winding up a volley or a strike. */
  windup: 'volley' | 'strike' | null;
  /** It struck: from here. */
  struck: Vec3 | null;
  /** It was caught mid-strike. */
  caught: boolean;
  /** Pip's net caught it: here. */
  netted: Vec3 | null;
  /** It tore free of the net. */
  free: Vec3 | null;
  /** Netted, it's about to lash out (the warning), or did. */
  lash: 'warn' | 'fire' | null;
  /** Pip beeps: where it is, whether it's about to strike, and how full the lock is. */
  beep: { at: Vec3; urgent: boolean; lock: number } | null;
  /** Hollows to call up, here. */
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
  /** The stare: your eyes came onto its lens, went off it; it jinked; it's seen, all of it (beaten). */
  held: boolean;
  lost: boolean;
  jinked: boolean;
  seen: boolean;
}

const half = (b: Boss) => b.hp <= CULL.hp / 2;
const pick = <T,>(b: Boss, pair: readonly T[]) => pair[half(b) ? 1 : 0];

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
    looked: false,
    seen: 0,
    fired: 0,
    lastAttack: 'lunge',
    elev: 0,
    caught: false,
    beep: 0,
    lock: 0,
    cooldown: 0,
    lashed: false,
    cinematic: false,
    summonIn: 4,
    risen: false,
    riseFrom: null,
    full: null,
    skipToFull: false,
  };
}

/** Its hollows: from half health, one called up every so often (no more than this many about). */
export const HOLLOWS = { every: 7, max: 2, distance: 12 };

export const cullCentre = (b: Boss): Vec3 => ({ x: b.pos.x, y: b.pos.y + CULL.centreY, z: b.pos.z });

/** Committed to something (firing, striking, caught, netted): it's there, looked at or not. */
export const cullCommitted = (b: Boss) => b.mode === 'volley' || b.mode === 'strike' || b.mode === 'dazed' || b.mode === 'netted';
/** Solid: shots hit it. Only while it's committed (the rest of the time it's not quite there). Its final form:
 *  always (shots glance off its lens). */
export const cullTangible = (b: Boss) => (b.cull?.full ? b.mode === 'idle' : cullCommitted(b));
/** Drawn: committed, or anywhere you're not looking (while it's not fading out or away); rising. */
export const cullShown = (b: Boss) =>
  b.mode === 'intro' || b.mode === 'dying' || b.mode === 'transform' || !!b.cull?.full || cullCommitted(b) || ((b.mode === 'idle' || b.mode === 'lunge' || b.mode === 'warpIn') && !b.cull!.looked);
/** Pip can lock on to it now: it's somewhere, and you're not looking at it. */
const lockable = (b: Boss) => (b.mode === 'idle' || b.mode === 'warpIn' || b.mode === 'volley' || b.mode === 'lunge') && b.fade > 0.5 && !b.cull!.looked;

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
  m.riseFrom = { ...b.pos };
  m.lock = 0;
  b.hp = 0;
  b.charge = 0;
  b.strikes = [];
  setMode(b, 'transform');
}

/** Ridden into, up its edge: a third of it. 'stare' if that leaves it down to its last (the finish is a stare
 *  now); 'killed' if that's the last of it. */
export function cullRidden(b: Boss): 'hit' | 'stare' | 'killed' {
  const f = b.cull!.full!;
  b.hp = Math.max(0, Math.round((b.hp - FULL.ride) * 1000) / 1000);
  b.flash = 0.3;
  lensStruck(f);
  if (b.hp > 0 && b.hp <= STARE.at) {
    startStare(f, b.hp);
    return 'stare';
  }
  if (b.hp > 0) return 'hit';
  setMode(b, 'dying');
  b.charge = 0;
  return 'killed';
}

/** Into its final form, now. */
function unfold(b: Boss, ctx: BossContext): void {
  const m = b.cull!;
  m.risen = true;
  m.full = createFull(m.floorY, ctx.feet);
  const l = m.full.lens;
  b.pos = { x: l.x, y: l.y - CULL.centreY, z: l.z };
  b.hp = CULL.hp;
  b.fade = 1;
  b.charge = 0;
  setMode(b, 'idle');
}

/** A hit landed (the sim calls this after the damage). Mid-strike, that catches it. */
export function cullHit(b: Boss): void {
  if (b.mode === 'strike' && b.hp > 0) {
    b.cull!.caught = true;
    b.charge = 0;
    setMode(b, 'dazed');
  }
}

function keepIn(m: CullState, p: Vec3): Vec3 {
  return { x: Math.max(m.min.x, Math.min(m.max.x, p.x)), y: p.y, z: Math.max(m.min.z, Math.min(m.max.z, p.z)) };
}

/** Flat, unit: where you're looking (or, if you're looking straight up or down, -Z). */
function flatLook(ctx: BossContext): { x: number; z: number } {
  const l = ctx.look ?? { x: 0, y: 0, z: -1 };
  const d = Math.hypot(l.x, l.z);
  return d > 1e-3 ? { x: l.x / d, z: l.z / d } : { x: 0, z: -1 };
}

/** The spot `r` metres behind you (kept inside its arena), `elev` radians up from your level: at 0, on
 *  its floor as ever; higher, its middle that far over your eyes. */
export function behind(m: CullState, ctx: BossContext, r: number, elev = 0): Vec3 {
  const f = flatLook(ctx);
  const flat = r * Math.cos(elev);
  const y = elev > 0.01 ? Math.max(m.floorY, ctx.feet.y + 1.6 + r * Math.sin(elev) - CULL.centreY) : m.floorY;
  return keepIn(m, { x: ctx.feet.x - f.x * flat, y, z: ctx.feet.z - f.z * flat });
}

/** Where it comes back this time: level with you, or up over you. */
function perch(b: Boss, ctx: BossContext): number {
  if (ctx.rng() >= pick(b, CULL.highChance)) return 0;
  const [lo, hi] = CULL.perches;
  return half(b) ? lo + (hi - lo) * (0.4 + 0.6 * ctx.rng()) : lo + (hi - lo) * 0.7 * ctx.rng();
}

/** Is it being looked at: near the middle of your view, with a clear line? */
export function lookedAt(b: Boss, ctx: BossContext): boolean {
  if (!ctx.look || !ctx.eye) return false;
  const c = cullCentre(b);
  const d = { x: c.x - ctx.eye.x, y: c.y - ctx.eye.y, z: c.z - ctx.eye.z };
  const len = Math.hypot(d.x, d.y, d.z) || 1;
  const cos = (d.x * ctx.look.x + d.y * ctx.look.y + d.z * ctx.look.z) / len;
  // Its whole body counts, not just its middle: the closer it is, the wider it is in your view
  const cone = CULL.lookCone + Math.atan(CULL.radius / len);
  if (Math.acos(Math.max(-1, Math.min(1, cos))) > cone) return false;
  return !ctx.sight || ctx.sight(ctx.eye, c).clear;
}

/** Can Pip (at your shoulder) see it, and is it near enough to net? */
function inReach(b: Boss, ctx: BossContext): boolean {
  const c = cullCentre(b);
  if (Math.hypot(c.x - ctx.feet.x, c.z - ctx.feet.z) > CULL.lockRange) return false;
  return !ctx.eye || !ctx.sight || ctx.sight(ctx.eye, c).clear;
}

function shot(b: Boss, chest: Vec3, rng: () => number): EnemyShot {
  const from = cullCentre(b);
  const aim = { x: chest.x + (rng() - 0.5) * 0.6, y: chest.y + (rng() - 0.5) * 0.3, z: chest.z + (rng() - 0.5) * 0.6 };
  const dx = aim.x - from.x, dy = aim.y - from.y, dz = aim.z - from.z;
  const l = Math.hypot(dx, dy, dz) || 1;
  const s = CULL.shotSpeed;
  return { pos: from, vel: { x: (dx / l) * s, y: (dy / l) * s, z: (dz / l) * s }, life: ENEMY_SHOT.life, look: 'void', damage: CULL.shotDamage };
}

/** Netted, it lashes out: a ring of shots, every way at once. Level with you, flat; up over you, a cone of
 *  them down through the ring round you (where you stand is the gap: stay put, or step well out). */
function lash(b: Boss, chest: Vec3): EnemyShot[] {
  const from = { ...cullCentre(b) };
  from.y -= 0.6;
  const drop = from.y - chest.y;
  const r = Math.max(3, Math.hypot(chest.x - from.x, chest.z - from.z));
  const out: EnemyShot[] = [];
  for (let i = 0; i < CULL.lashCount; i++) {
    const a = b.yaw + (i / CULL.lashCount) * Math.PI * 2;
    const s = CULL.shotSpeed * 0.8;
    const dx = Math.sin(a) * r, dz = Math.cos(a) * r, dy = drop > 2 ? -drop : 0;
    const l = Math.hypot(dx, dy, dz);
    out.push({ pos: { ...from }, vel: { x: (dx / l) * s, y: (dy / l) * s, z: (dz / l) * s }, life: ENEMY_SHOT.life, look: 'void', damage: CULL.shotDamage });
  }
  return out;
}

export function stepCull(b: Boss, dt: number, ctx: BossContext): CullOut {
  const m = b.cull!;
  const out: CullOut = { shots: [], gone: false, back: false, windup: null, struck: null, caught: false, netted: null, free: null, lash: null, beep: null, summon: [], beat: null, risen: false, framed: false, captured: false, echo: null, strikes: [], echoHurt: null, held: false, lost: false, jinked: false, seen: false };
  // Rising: the transformation
  if (b.mode === 'transform') {
    stepRise(b, dt, ctx, out);
    return out;
  }
  // Its final form
  if (m.full && b.mode !== 'dying' && b.mode !== 'dead') {
    b.fade = 1;
    const fo = stepFull(m.full, dt, {
      feet: ctx.feet, chest: ctx.chest, rng: ctx.rng, riding: !!ctx.riding, grounded: ctx.grounded ?? true,
      clear: (a, c) => !ctx.sight || ctx.sight(a, c).clear, hollows: ctx.hollows ?? 0, half: half(b), eye: ctx.eye, look: ctx.look,
    });
    const f = m.full;
    b.pos = { x: f.lens.x, y: f.lens.y - CULL.centreY, z: f.lens.z };
    out.shots = fo.shots;
    out.summon = fo.summon;
    out.framed = fo.framed;
    out.captured = fo.captured;
    out.echo = fo.echo;
    out.strikes = fo.strikes;
    out.echoHurt = fo.hurt;
    out.held = fo.held;
    out.lost = fo.lost;
    out.jinked = fo.jinked;
    b.charge = f.stage === 'stare' ? 0 : f.capture;
    // The stare: its health goes as you see it; seen, all of it, it's beaten
    if (f.stage === 'stare') b.hp = Math.max(0, Math.round(f.stareHp * (1 - f.stare) * 1000) / 1000);
    if (fo.seen) {
      b.hp = 0;
      b.charge = 0;
      setMode(b, 'dying');
      out.seen = true;
    }
    return out;
  }
  const facePlayer = () => {
    b.yaw = Math.atan2(-(ctx.feet.x - b.pos.x), -(ctx.feet.z - b.pos.z));
  };
  m.looked = b.mode !== 'dormant' && b.mode !== 'dead' && lookedAt(b, ctx);
  m.seen = m.looked ? m.seen + dt : 0;
  if (m.caught) {
    m.caught = false;
    out.caught = true;
  }
  /** Seen (for long enough) while it's not committed: it goes. */
  const seen = () => {
    if (m.seen < CULL.seenTime) return false;
    out.gone = true;
    b.charge = 0;
    m.lock = Math.max(0, m.lock - 0.35); // Pip loses some of its lock
    setMode(b, 'warpOut');
    return true;
  };
  /** Pip's net: it's held, solid, here. */
  const net = () => {
    m.lock = 0;
    m.lashed = false;
    b.charge = 0;
    out.netted = cullCentre(b);
    setMode(b, 'netted');
  };

  // Pip's lock: fills while it's there and you're not looking (and Pip's net is back)
  m.cooldown = Math.max(0, m.cooldown - dt);
  const fighting = b.mode !== 'dormant' && b.mode !== 'intro' && b.mode !== 'dying' && b.mode !== 'dead' && b.mode !== 'netted';
  if (fighting && m.cooldown <= 0 && lockable(b) && inReach(b, ctx)) m.lock = Math.min(1, m.lock + dt / pick(b, CULL.lockTime));
  else if (b.mode !== 'netted') m.lock = Math.max(0, m.lock - dt * CULL.lockDrain);

  // Pip beeps: quicker as its lock fills; urgent while it winds up a strike
  m.beep -= dt;
  if (m.beep <= 0 && fighting && !m.looked && b.fade > 0.3 && (m.lock > 0.02 || b.mode === 'strike' || b.mode === 'volley')) {
    const urgent = b.mode === 'strike';
    m.beep = urgent ? CULL.beepEvery[1] : m.lock > 0.02 ? CULL.lockBeep[0] + (CULL.lockBeep[1] - CULL.lockBeep[0]) * m.lock : CULL.beepEvery[0];
    out.beep = { at: cullCentre(b), urgent, lock: m.lock };
  }
  // Its hollows, from half health
  if (fighting && half(b)) {
    m.summonIn -= dt;
    if (m.summonIn <= 0) {
      m.summonIn = HOLLOWS.every;
      if ((ctx.hollows ?? 0) < HOLLOWS.max) {
        const a = ctx.rng() * Math.PI * 2;
        out.summon.push({ x: ctx.feet.x + Math.sin(a) * HOLLOWS.distance, y: ctx.feet.y + 1.2, z: ctx.feet.z + Math.cos(a) * HOLLOWS.distance });
      }
    }
  }
  // Full: the net
  if (fighting && m.lock >= 1 && (b.mode === 'idle' || b.mode === 'warpIn' || b.mode === 'volley' || b.mode === 'lunge')) {
    net();
    return out;
  }

  switch (b.mode) {
    case 'dormant':
    case 'dead':
      break;
    case 'intro': {
      // It shows itself, the once: in the middle of its hall, where you can see it
      facePlayer();
      const len = m.cinematic ? VOID.cine.end : CULL.introTime;
      b.fade = Math.min(1, b.t / 1.2);
      b.introFill = Math.max(0, Math.min(1, (b.t - (len - 3) ) / 2.6));
      if (m.cinematic) {
        // It rises over the hall while it takes it apart, and comes down to face you at the end
        const c = VOID.cine;
        const up = Math.min(1, Math.max(0, (b.t - c.rise) / 1.6));
        const down = Math.min(1, Math.max(0, (b.t - (c.end - 2.6)) / 1.6));
        const e = (k: number) => k * k * (3 - 2 * k);
        b.pos.y = m.floorY + 3.2 * e(up) * (1 - e(down));
        b.charge = b.t > c.wallsFrom - 0.4 && b.t < c.dropTo ? 0.35 + 0.25 * Math.sin(b.t * 9) : 0;
      }
      if (b.t >= len && m.skipToFull) {
        // Tried again, after its final form beat you: straight back to that
        m.skipToFull = false;
        unfold(b, ctx);
        out.risen = true;
        break;
      }
      if (b.t >= len) {
        // ...and then it isn't there
        b.pos.y = m.floorY;
        b.charge = 0;
        out.gone = true;
        setMode(b, 'warpOut');
      }
      break;
    }
    case 'idle': {
      // Stalking: round to wherever is behind you
      facePlayer();
      b.fade = Math.min(1, b.fade + dt * 4);
      if (seen()) break;
      const r = pick(b, CULL.stalkRadius);
      const want = behind(m, ctx, r, m.elev);
      const dx = want.x - b.pos.x, dy = want.y - b.pos.y, dz = want.z - b.pos.z;
      const d = Math.hypot(dx, dy, dz);
      const step = pick(b, CULL.stalkSpeed) * dt;
      if (d > 1e-3) {
        const k = Math.min(d, step) / d;
        const p = keepIn(m, { x: b.pos.x + dx * k, y: b.pos.y + dy * k, z: b.pos.z + dz * k });
        b.pos.x = p.x;
        b.pos.y = p.y;
        b.pos.z = p.z;
      }
      if (b.t >= pick(b, CULL.idleTime)) {
        const next = b.hp <= CULL.lastPhase ? 'lunge' : half(b) ? (m.lastAttack === 'volley' ? 'lunge' : 'volley') : 'volley';
        m.lastAttack = next;
        m.fired = 0;
        if (next === 'volley') out.windup = 'volley';
        setMode(b, next);
      }
      break;
    }
    case 'warpOut':
      // Fading out, then nowhere a moment, then back behind you
      b.fade = Math.max(0, 1 - b.t / CULL.goneTime);
      if (b.t >= CULL.goneTime + pick(b, CULL.awayTime)) {
        m.elev = perch(b, ctx);
        b.pos = behind(m, ctx, pick(b, CULL.stalkRadius), m.elev);
        facePlayer();
        out.back = true;
        setMode(b, 'warpIn');
      }
      break;
    case 'warpIn':
      facePlayer();
      b.fade = Math.min(1, b.t / CULL.backTime);
      if (seen()) break;
      if (b.t >= CULL.backTime) setMode(b, 'idle');
      break;
    case 'volley': {
      // It has to be somewhere to shoot: here, solid, until it's done
      facePlayer();
      b.fade = 1;
      const wind = pick(b, CULL.volleyWind), n = pick(b, CULL.volleyCount), every = pick(b, CULL.volleyEvery);
      b.charge = Math.min(1, b.t / wind);
      if (m.fired < n && b.t >= wind + m.fired * every) {
        out.shots.push(shot(b, ctx.chest, ctx.rng));
        m.fired++;
      }
      if (m.fired >= n && b.t >= wind + (n - 1) * every + CULL.after) {
        b.charge = 0;
        setMode(b, 'warpOut'); // and it slips away
      }
      break;
    }
    case 'lunge': {
      // Coming for you, from behind. Look at it and it's gone
      facePlayer();
      b.fade = Math.min(1, b.fade + dt * 4);
      if (seen()) break;
      // From up over you, it's a dive: down to behind you, at your level
      const want = behind(m, ctx, CULL.reach * 0.8);
      want.y = Math.max(m.floorY - 1.5, ctx.feet.y);
      const dx = want.x - b.pos.x, dy = want.y - b.pos.y, dz = want.z - b.pos.z;
      const d = Math.hypot(dx, dy, dz);
      const step = pick(b, CULL.lungeSpeed) * (dy < -1 ? 1.4 : 1) * dt;
      if (d > 1e-3) {
        const k = Math.min(d, step) / d;
        b.pos.x += dx * k;
        b.pos.y += dy * k;
        b.pos.z += dz * k;
      }
      if (d < 0.4) {
        // Right behind you: if Pip's net is back, it's caught there and then
        if (m.cooldown <= 0 && inReach(b, ctx)) net();
        else {
          out.windup = 'strike';
          setMode(b, 'strike');
        }
      } else if (b.t > 4) setMode(b, 'idle'); // couldn't get round you: try something else
      break;
    }
    case 'strike':
      // Right behind you, winding up: solid now. Turn and hit it
      facePlayer();
      b.fade = 1;
      b.charge = Math.min(1, b.t / pick(b, CULL.windup));
      if (b.t >= pick(b, CULL.windup)) {
        out.struck = cullCentre(b);
        b.charge = 0;
        setMode(b, 'warpOut');
      }
      break;
    case 'netted': {
      // Held in Pip's net: solid, seen, open. It struggles
      b.fade = 1;
      if (half(b) && !m.lashed) {
        // It lashes out once: a warning (it glows), then a ring of shots
        const w = b.t - (CULL.lashAt - CULL.lashWarn);
        if (w >= 0 && w - dt < 0) out.lash = 'warn';
        b.charge = w >= 0 ? Math.min(1, w / CULL.lashWarn) : 0;
        if (b.t >= CULL.lashAt) {
          m.lashed = true;
          b.charge = 0;
          out.shots.push(...lash(b, ctx.chest));
          out.lash = 'fire';
        }
      }
      if (b.t >= pick(b, CULL.netTime)) {
        // It tears free, and slips away; Pip needs its net back
        out.free = cullCentre(b);
        b.charge = 0;
        m.cooldown = pick(b, CULL.netCooldown);
        setMode(b, 'warpOut');
      }
      break;
    }
    case 'dazed':
      // Caught: seen, and still here. Open
      b.fade = 1;
      b.yaw += dt * 0.6;
      if (b.t >= CULL.dazedTime) setMode(b, 'warpOut');
      break;
    case 'dying':
      b.fade = 1;
      b.charge = 0;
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

/** Does its strike reach you? */
export const strikeReaches = (from: Vec3, feet: Vec3) => Math.hypot(from.x - feet.x, from.z - feet.z) < CULL.reach + 0.6 && Math.abs(feet.y - (from.y - CULL.centreY)) < 2.5;
