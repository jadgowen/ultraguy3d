// EDGE, CULL's second lieutenant (docs/story.md): a duellist robot whose blade is a sharpened edge of the
// world. It fights you on the bridge once the convoy is across.
//  - guard: it faces you with its blade up. Shots from the front glance off; get round its side, or
//    wait for an opening.
//  - slash: the blade glows, then a sweeping cut in front of it (step back, or out of its reach). At half
//    health, two in a row. Open from the front while it recovers.
//  - wave: it flings an edge along the bridge at waist height: jump over it, slide under it, or step aside.
//  - cut: it drives the blade into the bridge, and the section you're standing on glows, then falls away.
//    It grows back a few seconds later.
//  - dash: from far away it closes in fast, then slashes.
// Pure logic; boss.ts calls in here (types only from there, so no import loop).
import type { Boss, BossContext, BossMode, BossSpawn } from './boss';
import type { Box, Vec3 } from './collision';

export const EDGE = {
  radius: 0.9,
  centreY: 1.4,
  height: 2.8,
  introTime: 2.2,
  /** Shots this close to straight on (radians either side) glance off its guard. */
  guardAngle: 0.9,
  /** How fast he turns to face you (radians a second): run round him and you get to his side. */
  turnRate: [0.9, 1.3],
  /** ...faster while winding up a cut at you. */
  aimRate: 3.2,
  walkSpeed: [2.2, 3.0],
  /** It likes to fight this far from you. */
  closeIn: 3,
  idleTime: [1.1, 0.7],
  dashSpeed: 15,
  dashTime: 0.55,
  slashReach: 3.6,
  slashAngle: 1.2,
  slashWarn: [0.6, 0.45],
  slashActive: 0.16,
  slashRecover: [0.9, 0.7],
  slashDamage: 5,
  slashes: [1, 2],
  waveWarn: [0.6, 0.45],
  waveSpeed: [11, 13],
  /** The wave's width across, and the band of height it cuts through (feet above the deck). */
  waveWidth: 3.4,
  waveLow: 0.95,
  waveHigh: 1.45,
  waveLife: 3,
  waveDamage: 4,
  waveRecover: [0.8, 0.6],
  cutWarn: [1.1, 0.85],
  cutRecover: [1.3, 1.0],
  /** A cut section of bridge grows back after this long. */
  regrow: 6,
  contactDamage: 4,
  dyingTime: 2.6,
};

export interface EdgeWave {
  /** Its middle, at deck height. */
  pos: Vec3;
  dir: { x: number; z: number };
  life: number;
  hit: boolean;
}

export interface EdgeState {
  waves: EdgeWave[];
  /** The bridge section it's about to cut (glowing), during a cut. */
  cutGroup: string | null;
  /** Sections it has cut, growing back. */
  regrow: { group: string; t: number }[];
  /** Slashes left in this combo. */
  slashesLeft: number;
  /** This slash has already hit you. */
  slashHit: boolean;
  /** Where it's dashing to. */
  dashTo: Vec3 | null;
  /** Its deck: where it stands (it never falls). */
  floorY: number;
  /** It keeps to the bridge: these corners. */
  min: { x: number; z: number };
  max: { x: number; z: number };
}

export interface EdgeOut {
  /** The slash is cutting this step (the sim checks if you're in it). */
  slashing: boolean;
  /** A slash (of the combo) starts cutting this step. */
  slashStart: boolean;
  /** A cut lands: delete this section of bridge. */
  cut: string | null;
  /** These sections grow back. */
  regrown: string[];
  /** A wave was flung. */
  waveAt: Vec3 | null;
}

const isPhase2 = (b: Boss) => b.hp <= 14;
const pick = <T,>(b: Boss, pair: readonly T[]) => pair[isPhase2(b) ? 1 : 0];

function setMode(b: Boss, mode: BossMode): void {
  if (mode !== 'idle') b.last = mode;
  b.mode = mode;
  b.t = 0;
}

export function createEdge(spawn: BossSpawn): EdgeState {
  const cells = spawn.arena.length ? spawn.arena : [spawn.pos];
  const xs = cells.map((p) => p.x), zs = cells.map((p) => p.z);
  // Cells are 2 m: keep a little in from the outer edges
  return {
    waves: [], cutGroup: null, regrow: [], slashesLeft: 0, slashHit: false, dashTo: null, floorY: spawn.pos.y,
    min: { x: Math.min(...xs) - 0.4, z: Math.min(...zs) - 0.4 },
    max: { x: Math.max(...xs) + 0.4, z: Math.max(...zs) + 0.4 },
  };
}

export const edgeCentre = (b: Boss): Vec3 => ({ x: b.pos.x, y: b.pos.y + EDGE.centreY, z: b.pos.z });

export const edgeTangible = (b: Boss) => b.mode !== 'dormant' && b.mode !== 'intro' && b.mode !== 'dying' && b.mode !== 'dead';

/** Recovering from an attack: hits from the front land too. */
export function edgeOpen(b: Boss): boolean {
  switch (b.mode) {
    case 'slash': return b.t > pick(b, EDGE.slashWarn) + EDGE.slashActive && b.edge!.slashesLeft === 0;
    case 'wave': return b.t > pick(b, EDGE.waveWarn);
    case 'cut': return b.t > pick(b, EDGE.cutWarn);
    default: return false;
  }
}

/** Does its guard stop a hit landing at `at`? (From the front, unless it's open.) */
export function edgeGuards(b: Boss, at: Vec3): boolean {
  if (edgeOpen(b)) return false;
  const fx = -Math.sin(b.yaw), fz = -Math.cos(b.yaw);
  const dx = at.x - b.pos.x, dz = at.z - b.pos.z;
  const d = Math.hypot(dx, dz);
  if (d < 1e-6) return false;
  return (dx * fx + dz * fz) / d > Math.cos(EDGE.guardAngle);
}

export function edgeTouches(b: Boss, box: Box): boolean {
  if (!edgeTangible(b)) return false;
  const cx = Math.max(box.min.x, Math.min(b.pos.x, box.max.x));
  const cz = Math.max(box.min.z, Math.min(b.pos.z, box.max.z));
  const overlapY = box.min.y < b.pos.y + EDGE.height && box.max.y > b.pos.y;
  return overlapY && Math.hypot(cx - b.pos.x, cz - b.pos.z) < 0.6;
}

/** Is the player in the slash's sweep? */
export function slashHits(b: Boss, feet: Vec3): boolean {
  const dx = feet.x - b.pos.x, dz = feet.z - b.pos.z;
  const d = Math.hypot(dx, dz);
  if (d > EDGE.slashReach || Math.abs(feet.y - b.pos.y) > 2) return false;
  if (d < 0.8) return true;
  const fx = -Math.sin(b.yaw), fz = -Math.cos(b.yaw);
  return (dx * fx + dz * fz) / d > Math.cos(EDGE.slashAngle);
}

/** Does this wave catch the player's box? (Over it, under it, or past its end and it misses.) */
export function waveCatches(w: EdgeWave, box: Box): boolean {
  if (w.hit) return false;
  const cx = (box.min.x + box.max.x) / 2, cz = (box.min.z + box.max.z) / 2;
  const dx = cx - w.pos.x, dz = cz - w.pos.z;
  const along = dx * w.dir.x + dz * w.dir.z;
  const across = Math.abs(dx * -w.dir.z + dz * w.dir.x);
  if (Math.abs(along) > 0.6 || across > EDGE.waveWidth / 2 + 0.35) return false;
  return box.min.y < w.pos.y + EDGE.waveHigh && box.max.y > w.pos.y + EDGE.waveLow;
}

/** Turns toward a point, at most `rate * dt` this step (Infinity: at once). */
function face(b: Boss, to: Vec3, rate = Infinity, dt = 0): void {
  const want = Math.atan2(-(to.x - b.pos.x), -(to.z - b.pos.z));
  let d = want - b.yaw;
  d = Math.atan2(Math.sin(d), Math.cos(d));
  const max = rate === Infinity ? Infinity : rate * dt;
  b.yaw += Math.abs(d) <= max ? d : Math.sign(d) * max;
}

/** Walks toward a point, stopping `keep` short of it. */
function walk(b: Boss, to: Vec3, speed: number, keep: number, dt: number): void {
  const dx = to.x - b.pos.x, dz = to.z - b.pos.z;
  const d = Math.hypot(dx, dz);
  if (d <= keep) return;
  const step = Math.min(d - keep, speed * dt);
  b.pos.x += (dx / d) * step;
  b.pos.z += (dz / d) * step;
}

function chooseNext(b: Boss, ctx: BossContext): void {
  const e = b.edge!;
  const d = Math.hypot(ctx.feet.x - b.pos.x, ctx.feet.z - b.pos.z);
  const r = ctx.rng();
  if (d < EDGE.slashReach - 0.3) {
    setMode(b, r < 0.75 || !ctx.deckUnder ? 'slash' : 'cut');
  } else if (d > 9) {
    setMode(b, r < 0.4 ? 'dash' : r < 0.75 ? 'wave' : ctx.deckUnder ? 'cut' : 'wave');
  } else {
    setMode(b, r < 0.35 ? 'wave' : r < 0.6 && ctx.deckUnder ? 'cut' : 'dash');
  }
  if (b.mode === 'slash') e.slashesLeft = pick(b, EDGE.slashes) - 1;
  if (b.mode === 'cut') e.cutGroup = ctx.deckUnder ?? null;
  if (b.mode === 'dash') e.dashTo = { ...ctx.feet };
  e.slashHit = false;
}

export function stepEdge(b: Boss, dt: number, ctx: BossContext): EdgeOut {
  const e = b.edge!;
  const out: EdgeOut = { slashing: false, slashStart: false, cut: null, regrown: [], waveAt: null };
  // Waves fly on; cut sections grow back, whatever it's doing
  for (let i = e.waves.length - 1; i >= 0; i--) {
    const w = e.waves[i];
    w.pos.x += w.dir.x * pick(b, EDGE.waveSpeed) * dt;
    w.pos.z += w.dir.z * pick(b, EDGE.waveSpeed) * dt;
    w.life -= dt;
    if (w.life <= 0) e.waves.splice(i, 1);
  }
  for (let i = e.regrow.length - 1; i >= 0; i--) {
    e.regrow[i].t -= dt;
    if (e.regrow[i].t <= 0) {
      out.regrown.push(e.regrow[i].group);
      e.regrow.splice(i, 1);
    }
  }
  b.pos.y = e.floorY;
  b.pos.x = Math.max(e.min.x, Math.min(e.max.x, b.pos.x));
  b.pos.z = Math.max(e.min.z, Math.min(e.max.z, b.pos.z));

  switch (b.mode) {
    case 'dormant':
    case 'dead':
      break;
    case 'intro':
      // Lands on the bridge from above while its bar fills
      face(b, ctx.feet);
      b.fade = 1;
      b.introFill = Math.max(0, Math.min(1, (b.t - 0.4) / (EDGE.introTime - 0.4)));
      if (b.t >= EDGE.introTime) setMode(b, 'idle');
      break;
    case 'idle':
      // On guard: closing in, blade up, turning to keep you in front
      face(b, ctx.feet, pick(b, EDGE.turnRate), dt);
      walk(b, ctx.feet, pick(b, EDGE.walkSpeed), EDGE.closeIn, dt);
      if (b.t >= pick(b, EDGE.idleTime)) chooseNext(b, ctx);
      break;
    case 'dash': {
      const to = e.dashTo ?? ctx.feet;
      face(b, to);
      walk(b, to, EDGE.dashSpeed, 2.2, dt);
      if (b.t >= EDGE.dashTime || Math.hypot(to.x - b.pos.x, to.z - b.pos.z) <= 2.3) {
        setMode(b, 'slash');
        e.slashesLeft = pick(b, EDGE.slashes) - 1;
        e.slashHit = false;
      }
      break;
    }
    case 'slash': {
      const warn = pick(b, EDGE.slashWarn);
      if (b.t < warn) face(b, ctx.feet, EDGE.aimRate, dt); // tracks you while it winds up
      if (b.t >= warn && b.t < warn + EDGE.slashActive) out.slashing = !e.slashHit;
      if (b.t >= warn && b.t - dt < warn) out.slashStart = true;
      if (b.t >= warn + EDGE.slashActive && e.slashesLeft > 0) {
        // The next cut of the combo, straight away
        e.slashesLeft--;
        e.slashHit = false;
        b.t = warn * 0.4;
      }
      if (b.t >= warn + EDGE.slashActive + pick(b, EDGE.slashRecover)) setMode(b, 'idle');
      break;
    }
    case 'wave': {
      const warn = pick(b, EDGE.waveWarn);
      if (b.t < warn) face(b, ctx.feet, EDGE.aimRate, dt);
      if (b.t >= warn && b.t - dt < warn) {
        const dir = { x: -Math.sin(b.yaw), z: -Math.cos(b.yaw) };
        const w = { pos: { x: b.pos.x + dir.x * 1.2, y: e.floorY, z: b.pos.z + dir.z * 1.2 }, dir, life: EDGE.waveLife, hit: false };
        e.waves.push(w);
        out.waveAt = { ...w.pos };
      }
      if (b.t >= warn + pick(b, EDGE.waveRecover)) setMode(b, 'idle');
      break;
    }
    case 'cut': {
      const warn = pick(b, EDGE.cutWarn);
      if (b.t < warn) face(b, ctx.feet, EDGE.aimRate, dt);
      if (b.t >= warn && b.t - dt < warn && e.cutGroup) {
        out.cut = e.cutGroup;
        e.regrow.push({ group: e.cutGroup, t: EDGE.regrow });
        e.cutGroup = null;
      }
      if (b.t >= warn + pick(b, EDGE.cutRecover)) setMode(b, 'idle');
      break;
    }
    case 'dying':
      e.waves = [];
      e.cutGroup = null;
      if (b.t >= EDGE.dyingTime) setMode(b, 'dead');
      break;
  }
  return out;
}
