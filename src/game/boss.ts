// Bosses: what they share (health, weaknesses, the intro, dying) and VOLT's fight. TIDE's is in tide.ts.
//
// Weaknesses follow the 2D game: each boss takes WEAKNESS_DAMAGE from one weapon, and 1 from any other boss
// weapon. The Ultra Gun does its usual (a bolt, or the Ultra Blast). All of it times BOSS_TOUGHNESS.
//
// VOLT, the Tesla Knight from the 2D game, now in 3D:
//  - warp: fades out (can't be hit) and reappears somewhere else in the room, away from you
//  - orbs: his battery charges, then a fan of electric orbs flies at you (two fans at half health)
//  - strike: glowing marks appear where you stand, one after another; lightning falls on each a
//    moment later. Keep moving.
// At half health he's faster and throws more. After a hit he can't be hurt for a moment: shots
// that land then glance off. Pure logic.
import type { Box, Vec3 } from './collision';
import { ENEMY_SHOT, type EnemyShot } from './enemies';
import { TIDE, type TideState, createTide, stepTide, tideCentre, tideTangible, tideTouches } from './tide';
import type { ToolId } from './tools';
import { FACE, type FaceOut, type FaceState, type PodSite, createFace, faceCentre, faceRadius, faceTangible, faceTouches, hitShell, stepFace } from './face';
import { EDGE, type EdgeOut, type EdgeState, createEdge, edgeBreak, edgeCentre, edgeGuards, edgeTangible, edgeTouches, stepEdge } from './edge';
import { VERTEX, type VertexOut, type VertexState, createVertex, stepVertex, vertexCentre, vertexKnock, vertexOpen, vertexTangible, vertexTouches } from './vertex';
import type { WeaponId } from './weapons';
import { RAY, type RayOut, type RayState, createRay, rayCentre, rayFloor, rayHurt, rayOpen, rayTangible, rayTouches, stepRay } from './ray';
import type { Sight } from './watch';
import { NORMAL, type NormalOut, type NormalState, createNormal, normalCentre, normalFloor, normalOpen, normalTangible, normalTouches, stepNormal } from './normal';
import type { RoomSpec } from './turn';
import { MESH, type MeshOut, type MeshState, createMesh, meshCentre, meshHurt, meshOpen, meshRadius, meshTangible, meshTouches, stepMesh } from './meshboss';
import { CULL, type CullOut, type CullState, createCull, cullCentre, cullFloor, cullHit, cullRise, cullTakes, cullTangible, cullTouches, stepCull } from './cull';
import { FULL, INSIDE } from './cullFull';
import { CLIP, type ClipOut, type ClipState, clipCentre, clipFloor, clipHurt, clipTangible, clipTouches, createClip, stepClip } from './clip';
import { DEPTH, type DepthOut, type DepthState, createDepth, depthCentre, depthTangible, stepDepth } from './depth';
import { SPLINE, type SplineOut, type SplineState, createSpline, splineCentre, splineFloor, splineOpen, splineTangible, splineTouches, stepSpline } from './spline';
import { PENROSE, type PenroseOut, type PenroseState, createPenrose, penroseCentre, penroseFloor, penroseHurt, penroseTakes, penroseOpen, penroseTangible, penroseTouches, stepPenrose } from './penrose';
import { SCALE, scaleFloor, scaleHurt, type ScaleOut, type ScaleState, createScale, scaleCentre, scaleOpen, scaleRadius, scaleTangible, scaleTouches, stepScale } from './scale';
import { FOG, type FogOut, type FogState, createFog, fogCentre, fogFloor, fogHurt, fogRadius, fogTangible, fogTouches, stepFog } from './fog';

export type BossKind = 'volt' | 'tide' | 'vertex' | 'edge' | 'face' | 'ray' | 'fog' | 'normal' | 'clip' | 'depth' | 'mesh' | 'cull' | 'scale' | 'vantage' | 'spline';

export interface BossSpawn {
  kind: BossKind;
  /** Volt: feet. Tide: the middle of his pool, at the water's surface. */
  pos: Vec3;
  /** Volt: floor points he can warp to. Tide: his pool's cells (he circles inside them). */
  arena: Vec3[];
  /** NORMAL: the turning room it fights in. */
  room?: RoomSpec;
  /** FACE: where its pods can latch (walls, pylons). */
  sites?: PodSite[];
  /** ...its hall's pylons, and its floor (where it can roll). */
  pillars?: Vec3[];
  hall?: Box;
  /** FOG: its grove's lanterns (where the flame is). (Its standing stones are its `perches`.) */
  lanterns?: Vec3[];
  /** EDGE: the roof he's up on, the first time. */
  perches?: Vec3[];
  /** Where you stand for its cinematic. */
  stand?: Vec3;
  /** EDGE: the middle of his square. */
  square?: Vec3;
}

export interface BossDef {
  name: string;
  /** The weapon you win (the first game's bosses)... */
  reward: WeaponId | null;
  /** ...or the tool (the story's). */
  tool?: ToolId;
  /** Takes WEAKNESS_DAMAGE from this one. */
  weakness: WeaponId | null;
  hp: number;
  /** Damage from touching him. */
  contactDamage: number;
}

/** The 2D game's weakness loop: Volt is weak to Scrap's saw, Tide to Volt's spark. */
export const BOSS_DEFS: Record<BossKind, BossDef> = {
  volt: { name: 'VOLT', reward: 'spark', weakness: 'saw', hp: 28, contactDamage: 4 },
  tide: { name: 'TIDE', reward: 'bubble', weakness: 'spark', hp: 28, contactDamage: 5 },
  // The story's bosses have no weakness: they give tools, not weapons
  vertex: { name: 'VERTEX', reward: null, tool: 'springBoots', weakness: null, hp: VERTEX.hp, contactDamage: VERTEX.contactDamage },
  edge: { name: 'EDGE', reward: null, tool: 'edgeBlade', weakness: null, hp: EDGE.hp, contactDamage: EDGE.contactDamage },
  face: { name: 'FACE', reward: null, tool: 'aegisShell', weakness: null, hp: 28, contactDamage: FACE.contactDamage },
  ray: { name: 'RAY', reward: null, tool: 'rayLine', weakness: null, hp: RAY.hp, contactDamage: RAY.contactDamage },
  fog: { name: 'FOG', reward: null, weakness: null, hp: FOG.hp, contactDamage: FOG.contactDamage },
  normal: { name: 'NORMAL', reward: null, tool: 'gravityBoots', weakness: null, hp: NORMAL.hp, contactDamage: NORMAL.contactDamage },
  clip: { name: 'CLIP', reward: null, tool: 'clipDash', weakness: null, hp: CLIP.hp, contactDamage: CLIP.contactDamage },
  // The one that sorts: what you take from it is the Ultra Gun's new focus (the gun works again)
  depth: { name: 'DEPTH', reward: null, weakness: null, hp: DEPTH.hp, contactDamage: DEPTH.contactDamage },
  // The lieutenants' last stand: nothing to take from it but the way on
  mesh: { name: 'MESH', reward: null, weakness: null, hp: MESH.hp, contactDamage: MESH.contactDamage },
  // Too big for you: fought in Rivet's walker (nothing to take but a handle for the wall)
  scale: { name: 'SCALE', reward: null, weakness: null, hp: SCALE.hp, contactDamage: SCALE.contactDamage },
  // Ride it to hurt it (nothing to take but a node for the wall)
  spline: { name: 'SPLINE', reward: null, weakness: null, hp: SPLINE.hp, contactDamage: SPLINE.contactDamage },
  // Only real from one place (nothing to take: its trophy's a corner that doesn't meet)
  vantage: { name: 'VANTAGE', reward: null, weakness: null, hp: PENROSE.hp, contactDamage: PENROSE.contactDamage },
  // The end of it: nothing to take, only the ending
  cull: { name: 'CULL', reward: null, weakness: null, hp: CULL.hp, contactDamage: CULL.contactDamage },
};

export const WEAKNESS_DAMAGE = 4;
/**
 * Bosses take this share of what your weapons do. They used to shrug off shots for a moment after each hit;
 * now every bolt lands, so this is them having 2.5x the health against your weapons. What their arenas do
 * to them (the gears, the spikes, their own shots sent back) isn't scaled: that takes it straight off.
 */
export const BOSS_TOUGHNESS = 0.4;

export const VOLT = {
  hp: 28,
  radius: 1.0, // hit sphere around his middle
  centreY: 1.3,
  height: 2.6,
  introTime: 2.2, // warps in while his bar fills
  idleTime: [1.3, 0.8], // [normal, at half health]
  warpTime: 0.5,
  warpMinDist: 6,
  orbCharge: [0.9, 0.6],
  orbFans: [1, 2],
  orbCount: [3, 5],
  orbSpread: 0.28, // radians between orbs
  orbSpeed: 10,
  orbDamage: 3,
  strikeMarks: [2, 3],
  strikeEvery: [0.7, 0.5],
  strikeWarn: [1.0, 0.8],
  strikeRadius: 1.5,
  strikeDamage: 6,
  boltShow: 0.3,
  contactDamage: 4,
  dyingTime: 2.6,
};

export type BossMode = 'dormant' | 'intro' | 'idle' | 'warpOut' | 'warpIn' | 'orbs' | 'strike' | 'surface' | 'lunge' | 'bounce' | 'slam' | 'bank' | 'crack' | 'slash' | 'wave' | 'dash' | 'volley' | 'pulse' | 'hop' | 'dazed' | 'sink' | 'phase' | 'burst' | 'dive' | 'stuck' | 'reorient' | 'rain' | 'netted' | 'panels' | 'pictures' | 'deploy' | 'scan' | 'fortify' | 'split' | 'merge' | 'echo' | 'grid' | 'pulled' | 'pinned' | 'focus' | 'caught' | 'counter' | 'siphon' | 'bits' | 'gaze' | 'arms' | 'flash' | 'suns' | 'hunt' | 'fade' | 'last' | 'gale' | 'sweep' | 'ring' | 'transform' | 'point' | 'heave' | 'fumble' | 'tear' | 'bolt' | 'hang' | 'roll' | 'mask' | 'press' | 'shout' | 'drop' | 'plumb' | 'away' | 'dying' | 'dead';

export interface Strike {
  pos: Vec3; // on the floor
  /** Seconds until the lightning falls. */
  warn: number;
  /** Seconds the bolt still shows after falling (0 before it falls). */
  bolt: number;
}

export interface Boss {
  kind: BossKind;
  spawn: Vec3;
  arena: Vec3[];
  pos: Vec3; // feet
  hp: number;
  mode: BossMode;
  /** Seconds in the current mode. */
  t: number;
  invuln: number;
  flash: number;
  yaw: number;
  last: BossMode;
  /** 0 invisible .. 1 solid (warping, intro). */
  fade: number;
  /** 0..1: his battery, full when he casts. */
  charge: number;
  /** 0..1: how full his health bar has filled during the intro. */
  introFill: number;
  strikes: Strike[];
  marksPlaced: number;
  fansFired: number;
  /** Tide's swimming (null for the others). */
  tide: TideState | null;
  /** Vertex's bouncing (null for the others). */
  vertex: VertexState | null;
  /** Edge's duel (null for the others). */
  edge: EdgeState | null;
  /** Face's shell (null for the others). */
  face: FaceState | null;
  /** Ray's eye (null for the others). */
  ray: RayState | null;
  /** Fog's mist (null for the others). */
  fog: FogState | null;
  /** Normal's room (null for the others). */
  normal: NormalState | null;
  /** Clip's island (null for the others). */
  clip: ClipState | null;
  /** Depth's hatch (null for the others). */
  depth: DepthState | null;
  /** Mesh's forms (null for the others). */
  mesh: MeshState | null;
  /** Cull's hiding (null for the others). */
  cull: CullState | null;
  /** Scale's size (null for the others). */
  scale: ScaleState | null;
  /** Vantage's angle (null for the others). */
  penrose: PenroseState | null;
  /** Spline: its circuit, what it's drawn on it, its own line (null for the others). */
  spline: SplineState | null;
}

export interface BossContext {
  feet: Vec3;
  chest: Vec3;
  rng: () => number;
  /** Ray: what's on the line between two points. */
  sight?: (a: Vec3, b: Vec3) => Sight;
  /** Cull: where the player's eye is, and which way they look (a unit vector). */
  eye?: Vec3;
  look?: Vec3;
  /** Ray: the box you take up (its arms of light go over and under you). */
  body?: Box;
  /** Cull's final form: you're on one of its edges; you're standing; how many of its hollows are about. */
  riding?: boolean;
  grounded?: boolean;
  hollows?: number;
  /** Cull: the tiles you could stand on now, their tops; nothing can hurt you just now. */
  spots?: Vec3[];
  safe?: boolean;
  /** Clip: you're mid Clip Dash (not quite there). */
  ghost?: boolean;
}

export const bossDef = (b: Boss): BossDef => BOSS_DEFS[b.kind];

export interface BossOut {
  shots: EnemyShot[];
  /** Strikes whose lightning fell this step. */
  bolts: Strike[];
  /** A new mark appeared. */
  marked: boolean;
  /** Vertex: what happened this step. */
  vertex: VertexOut | null;
  /** Edge: what happened this step. */
  edge: EdgeOut | null;
  /** Face: what happened this step. */
  face: FaceOut | null;
  /** Ray: what happened this step. */
  ray: RayOut | null;
  /** Fog: what happened this step. */
  fog: FogOut | null;
  /** Normal: what happened this step. */
  normal: NormalOut | null;
  /** Clip: what happened this step. */
  clip: ClipOut | null;
  /** Depth: what happened this step. */
  depth: DepthOut | null;
  /** Mesh: what happened this step. */
  mesh: MeshOut | null;
  /** Cull: what happened this step. */
  cull: CullOut | null;
  /** Scale: what happened this step. */
  scale: ScaleOut | null;
  /** Vantage: what happened this step. */
  penrose: PenroseOut | null;
  /** Spline: what happened this step. */
  spline: SplineOut | null;
}

/** `lost`: FACE's extra panels, from the cores it salvaged before you. */
export function createBoss(spawn: BossSpawn, lost = 0): Boss {
  const b: Boss = {
    kind: spawn.kind,
    spawn: { ...spawn.pos },
    arena: spawn.arena,
    pos: { ...spawn.pos },
    hp: BOSS_DEFS[spawn.kind].hp,
    mode: 'dormant',
    t: 0,
    invuln: 0,
    flash: 0,
    yaw: 0,
    last: 'idle',
    fade: 0,
    charge: 0,
    introFill: 0,
    strikes: [],
    marksPlaced: 0,
    fansFired: 0,
    tide: spawn.kind === 'tide' ? createTide(spawn) : null,
    vertex: spawn.kind === 'vertex' ? createVertex(spawn) : null,
    edge: spawn.kind === 'edge' ? createEdge(spawn) : null,
    face: spawn.kind === 'face' ? createFace(spawn, lost) : null,
    ray: spawn.kind === 'ray' ? createRay(spawn) : null,
    fog: spawn.kind === 'fog' ? createFog(spawn) : null,
    normal: spawn.kind === 'normal' ? createNormal(spawn) : null,
    clip: spawn.kind === 'clip' ? createClip(spawn) : null,
    depth: spawn.kind === 'depth' ? createDepth(spawn) : null,
    mesh: spawn.kind === 'mesh' ? createMesh(spawn) : null,
    cull: spawn.kind === 'cull' ? createCull(spawn) : null,
    scale: spawn.kind === 'scale' ? createScale(spawn.pos, spawn.arena) : null,
    penrose: spawn.kind === 'vantage' ? createPenrose(spawn.pos) : null,
    spline: spawn.kind === 'spline' ? createSpline(spawn.pos) : null,
  };
  if (b.vertex) b.pos.y = b.vertex.floorY; // on the tower floor, not the water under it
  return b;
}

/** Where shots aim and hit: Volt's middle, Tide's head. */
export const bossCentre = (b: Boss): Vec3 =>
  b.tide ? tideCentre(b) : b.vertex ? vertexCentre(b) : b.edge ? edgeCentre(b) : b.face ? faceCentre(b) : b.ray ? rayCentre(b) : b.fog ? fogCentre(b) : b.normal ? normalCentre(b) : b.clip ? clipCentre(b) : b.mesh ? meshCentre(b) : b.depth ? depthCentre(b) : b.cull ? cullCentre(b) : b.scale ? scaleCentre(b) : b.penrose ? penroseCentre(b) : b.spline ? splineCentre(b) : { x: b.pos.x, y: b.pos.y + VOLT.centreY, z: b.pos.z };

/** Size of the part you shoot: Volt's middle, Tide's head. */
export const bossRadius = (b: Boss): number => (b.tide ? TIDE.headRadius : b.vertex ? VERTEX.radius : b.edge ? EDGE.radius : b.face ? faceRadius(b) : b.ray ? RAY.radius : b.fog ? fogRadius(b) : b.normal ? NORMAL.radius : b.clip ? CLIP.radius : b.mesh ? meshRadius(b) : b.depth ? DEPTH.half : b.cull ? (b.cull.full ? (b.cull.full.stage === 'inside' ? INSIDE.heartRadius : FULL.lensRadius) : CULL.radius) : b.scale ? scaleRadius(b) : b.penrose ? PENROSE.radius : b.spline ? SPLINE.headRadius : VOLT.radius);

/** Can be touched and shot (not warping or under water, not in the intro, not dead). */
export function tangible(b: Boss): boolean {
  if (b.tide) return tideTangible(b);
  if (b.vertex) return vertexTangible(b);
  if (b.edge) return edgeTangible(b);
  if (b.face) return faceTangible(b);
  if (b.ray) return rayTangible(b);
  if (b.fog) return fogTangible(b);
  if (b.normal) return normalTangible(b);
  if (b.clip) return clipTangible(b);
  if (b.mesh) return meshTangible(b);
  if (b.depth) return depthTangible(b);
  if (b.cull) return cullTangible(b);
  if (b.scale) return scaleTangible(b);
  if (b.penrose) return penroseTangible(b);
  if (b.spline) return splineTangible(b);
  return b.mode === 'idle' || b.mode === 'orbs' || b.mode === 'strike';
}

export const phase2 = (b: Boss) => b.hp <= BOSS_DEFS[b.kind].hp / 2;
/** The [normal, half health] value for this boss right now. */
export const pick = <T,>(b: Boss, pair: readonly [T, T] | readonly T[]) => pair[phase2(b) ? 1 : 0];

export function setMode(b: Boss, mode: BossMode): void {
  if (mode !== 'idle') b.last = mode;
  b.mode = mode;
  b.t = 0;
}

export function startIntro(b: Boss): void {
  if (b.mode === 'dormant') setMode(b, 'intro');
}

/**
 * A hit from the player's `weapon`. The Ultra Gun does `amount` (more when charged); its weakness
 * does WEAKNESS_DAMAGE; any other boss weapon does 1; all of it times BOSS_TOUGHNESS. Every hit lands (no
 * glancing off after one), unless the boss's own mechanics say otherwise (b.invuln).
 */
export function damageBoss(
  b: Boss,
  amount: number,
  weapon: WeaponId,
  at?: Vec3,
  dir?: Vec3,
  /** RAY: where you are (it matters if it can see you). */
  from?: Vec3,
  /** How many times harder than it comes (levels at Rivet's bench): what it does to it, not what it knocks aside. */
  power = 1,
): 'hit' | 'weak' | 'deflected' | 'guarded' | 'panel' | 'broke' | 'ripped' | 'killed' | 'risen' | 'ignored' {
  if (!tangible(b)) return 'ignored';
  if (b.cull && !cullTakes(b)) return 'deflected'; // (its armour; its great lens: only a ride up its edge gets to that)
  if (b.depth) return 'deflected'; // (nothing you have hurts it: only a cube dropped on its hatch, depthImpact)
  if (b.mesh && !meshOpen(b)) return 'deflected'; // (as you: only while it's getting its breath)
  if (b.edge && at && edgeGuards(b, at) && !edgeBreak(b, amount)) return 'guarded'; // (a full charge knocks his guard aside)
  if (b.ray && !rayOpen(b)) return 'guarded'; // its lid's shut
  if (b.normal && !normalOpen(b)) return 'deflected'; // on its feet: nothing gets through
  if (b.scale && !scaleOpen(b)) return 'deflected';
  if (b.penrose && !penroseOpen(b)) return 'deflected';
  if (b.spline && !splineOpen(b)) return 'deflected'; // it's all curve: only kinked does anything get through
  if (b.face && at) {
    // The shell takes it first: a panel, or through a gap to the core (or past it)
    const r = hitShell(b, amount, at, dir);
    if (r === 'panel' || r === 'broke' || r === 'guarded') return r;
    if (r === 'missed') return 'deflected';
  }
  // VERTEX's shell: shut, shots glance off; a full charge knocks it out of the air (and lands)
  if (b.vertex && !vertexOpen(b) && (b.invuln > 0 || !vertexKnock(b, amount))) return 'deflected';
  if (b.invuln > 0 || amount <= 0) return 'deflected';
  if (b.clip && b.hp <= clipFloor(b)) return 'deflected'; // down as far as this act goes: it's about to do something about it
  const weak = weapon === bossDef(b).weakness;
  const dmg0 = weak ? WEAKNESS_DAMAGE : weapon === 'buster' ? amount : 1;
  const dmg1 = dmg0 * BOSS_TOUGHNESS * power;
  const dmg = b.mesh ? meshHurt(b, dmg1) : b.clip ? clipHurt(b, dmg1) : b.ray ? rayHurt(b, amount, dmg1, from ?? null).dmg : b.scale ? scaleHurt(b, dmg1) : b.penrose ? penroseTakes(b, dmg1) : dmg1;
  b.hp = Math.max(b.spline ? splineFloor(b) : b.ray ? rayFloor(b) : b.fog ? fogFloor(b) : b.normal ? normalFloor(b) : b.scale ? scaleFloor(b) : b.penrose ? penroseFloor(b) : b.cull ? cullFloor(b) : 0, Math.round((b.hp - dmg) * 1000) / 1000); // (a fraction a bolt: kept tidy; SPLINE, no further than its phase goes; RAY, its act)
  b.flash = weak ? 0.25 : 0.12;
  if (b.cull) cullHit(b); // found, among its pictures
  if (b.fog) fogHurt(b, dmg); // hurt enough in the light, it goes down
  if (b.penrose) penroseHurt(b, dmg); // hurt enough, it turns away
  if (b.hp > 0) return weak ? 'weak' : 'hit';
  if (b.cull && !b.cull.risen) {
    // CULL doesn't fall: it rises
    cullRise(b);
    return 'risen';
  }
  setMode(b, 'dying');
  b.strikes = [];
  b.charge = 0;
  return 'killed';
}

/** Does his body touch the player's box? (Volt: a standing cylinder. Tide: his head and coils.) */
export function bossTouches(b: Boss, playerBox: Box): boolean {
  if (b.tide) return tideTouches(b, playerBox);
  if (b.vertex) return vertexTouches(b, playerBox);
  if (b.edge) return edgeTouches(b, playerBox);
  if (b.face) return faceTouches(b, playerBox);
  if (b.ray) return rayTouches(b, playerBox);
  if (b.fog) return fogTouches(b, playerBox);
  if (b.normal) return normalTouches(b, playerBox);
  if (b.clip) return clipTouches(b, playerBox);
  if (b.mesh) return meshTouches(b, playerBox);
  if (b.depth) return false; // (its tower's a block: you stand against it)
  if (b.cull) return cullTouches(b, playerBox);
  if (b.scale) return scaleTouches(b, playerBox);
  if (b.penrose) return penroseTouches(b, playerBox);
  if (b.spline) return splineTouches();
  if (!tangible(b)) return false;
  const cx = Math.max(playerBox.min.x, Math.min(b.pos.x, playerBox.max.x));
  const cz = Math.max(playerBox.min.z, Math.min(b.pos.z, playerBox.max.z));
  const overlapY = playerBox.min.y < b.pos.y + VOLT.height && playerBox.max.y > b.pos.y;
  return overlapY && Math.hypot(cx - b.pos.x, cz - b.pos.z) < 0.7;
}

/** Somewhere to warp to: a random spot far enough from the player, or else the farthest. */
function warpTarget(b: Boss, feet: Vec3, rng: () => number): Vec3 {
  const d = (p: Vec3) => Math.hypot(p.x - feet.x, p.z - feet.z);
  const far = b.arena.filter((p) => d(p) >= VOLT.warpMinDist && Math.hypot(p.x - b.pos.x, p.z - b.pos.z) > 2);
  if (far.length) return far[Math.floor(rng() * far.length)];
  return b.arena.reduce((a, p) => (d(p) > d(a) ? p : a), b.arena[0] ?? b.pos);
}

function chooseNext(b: Boss, rng: () => number): void {
  const pool = (['warpOut', 'orbs', 'strike', 'orbs'] as BossMode[]).filter((m) => m !== b.last);
  setMode(b, pool[Math.floor(rng() * pool.length)]);
  b.marksPlaced = 0;
  b.fansFired = 0;
}

function fan(b: Boss, chest: Vec3): EnemyShot[] {
  // From his raised right hand
  const right = { x: Math.cos(b.yaw), z: -Math.sin(b.yaw) };
  const hand = { x: b.pos.x + right.x * 0.7, y: b.pos.y + 2.1, z: b.pos.z + right.z * 0.7 };
  const dx = chest.x - hand.x, dy = chest.y - hand.y, dz = chest.z - hand.z;
  const flat = Math.hypot(dx, dz) || 1;
  const base = Math.atan2(dx, dz);
  const pitch = Math.atan2(dy, flat);
  const n = pick(b, VOLT.orbCount);
  const shots: EnemyShot[] = [];
  for (let i = 0; i < n; i++) {
    const a = base + (i - (n - 1) / 2) * VOLT.orbSpread;
    const s = VOLT.orbSpeed;
    shots.push({
      pos: { ...hand },
      vel: { x: Math.sin(a) * Math.cos(pitch) * s, y: Math.sin(pitch) * s, z: Math.cos(a) * Math.cos(pitch) * s },
      life: ENEMY_SHOT.life,
      look: 'orb',
      damage: VOLT.orbDamage,
    });
  }
  return shots;
}

export function stepBoss(b: Boss, dt: number, ctx: BossContext): BossOut {
  const out: BossOut = { shots: [], bolts: [], marked: false, vertex: null, edge: null, face: null, ray: null, fog: null, normal: null, clip: null, depth: null, mesh: null, cull: null, scale: null, penrose: null, spline: null };
  b.t += dt;
  b.invuln = Math.max(0, b.invuln - dt);
  b.flash = Math.max(0, b.flash - dt);
  if (b.tide) {
    out.shots = stepTide(b, dt, ctx);
    return out;
  }
  if (b.vertex) {
    out.vertex = stepVertex(b, dt, ctx);
    return out;
  }
  if (b.edge) {
    out.edge = stepEdge(b, dt, ctx);
    return out;
  }
  if (b.face) {
    out.face = stepFace(b, dt, ctx);
    out.shots = out.face.shots;
    return out;
  }
  if (b.ray) {
    out.ray = stepRay(b, dt, ctx);
    out.shots = out.ray.shots;
    return out;
  }
  if (b.fog) {
    out.fog = stepFog(b, dt, ctx);
    out.shots = out.fog.shots;
    return out;
  }
  if (b.normal) {
    out.normal = stepNormal(b, dt, ctx);
    out.shots = out.normal.shots;
    return out;
  }
  if (b.clip) {
    out.clip = stepClip(b, dt, ctx);
    out.shots = out.clip.shots;
    return out;
  }
  if (b.depth) {
    out.depth = stepDepth(b, dt, ctx);
    return out;
  }
  if (b.mesh) {
    out.mesh = stepMesh(b, dt, ctx);
    out.shots = out.mesh.shots;
    return out;
  }
  if (b.cull) {
    out.cull = stepCull(b, dt, ctx);
    out.shots = out.cull.shots;
    return out;
  }
  if (b.scale) {
    out.scale = stepScale(b, dt, ctx);
    out.shots = out.scale.shots;
    return out;
  }
  if (b.penrose) {
    out.penrose = stepPenrose(b, dt, ctx);
    out.shots = out.penrose.shots;
    return out;
  }
  if (b.spline) {
    out.spline = stepSpline(b, dt, ctx);
    out.shots = out.spline.shots;
    return out;
  }

  // Marks count down whatever he's doing now.
  for (let i = b.strikes.length - 1; i >= 0; i--) {
    const s = b.strikes[i];
    if (s.warn > 0) {
      s.warn -= dt;
      if (s.warn <= 0) {
        s.bolt = VOLT.boltShow;
        out.bolts.push(s);
      }
    } else {
      s.bolt -= dt;
      if (s.bolt <= 0) b.strikes.splice(i, 1);
    }
  }

  const facePlayer = () => {
    b.yaw = Math.atan2(-(ctx.feet.x - b.pos.x), -(ctx.feet.z - b.pos.z));
  };

  switch (b.mode) {
    case 'dormant':
    case 'dead':
      break;
    case 'intro':
      facePlayer();
      b.fade = Math.min(1, b.t / 0.8);
      b.introFill = Math.max(0, Math.min(1, (b.t - 0.4) / (VOLT.introTime - 0.4)));
      if (b.t >= VOLT.introTime) setMode(b, 'idle');
      break;
    case 'idle':
      facePlayer();
      b.charge = Math.max(0, b.charge - dt * 2);
      if (b.t >= pick(b, VOLT.idleTime)) chooseNext(b, ctx.rng);
      break;
    case 'warpOut':
      b.fade = Math.max(0, 1 - b.t / VOLT.warpTime);
      if (b.t >= VOLT.warpTime) {
        const to = warpTarget(b, ctx.feet, ctx.rng);
        b.pos = { ...to };
        setMode(b, 'warpIn');
      }
      break;
    case 'warpIn':
      facePlayer();
      b.fade = Math.min(1, b.t / VOLT.warpTime);
      if (b.t >= VOLT.warpTime) setMode(b, 'idle');
      break;
    case 'orbs': {
      facePlayer();
      const charge = pick(b, VOLT.orbCharge);
      const fans = pick(b, VOLT.orbFans);
      const nextAt = charge + b.fansFired * 0.5;
      b.charge = Math.min(1, b.t / charge);
      if (b.fansFired < fans && b.t >= nextAt) {
        out.shots.push(...fan(b, ctx.chest));
        b.fansFired++;
      }
      if (b.fansFired >= fans && b.t >= charge + (fans - 1) * 0.5 + 0.4) setMode(b, 'idle');
      break;
    }
    case 'strike': {
      facePlayer();
      b.charge = 1;
      const marks = pick(b, VOLT.strikeMarks);
      const every = pick(b, VOLT.strikeEvery);
      if (b.marksPlaced < marks && b.t >= 0.3 + b.marksPlaced * every) {
        b.strikes.push({ pos: { ...ctx.feet }, warn: pick(b, VOLT.strikeWarn), bolt: 0 });
        b.marksPlaced++;
        out.marked = true;
      }
      if (b.marksPlaced >= marks && b.t >= 0.3 + (marks - 1) * every + 0.4) setMode(b, 'idle');
      break;
    }
    case 'dying':
      if (b.t >= VOLT.dyingTime) setMode(b, 'dead');
      break;
  }
  return out;
}

/** Is the player under this bolt? (Jumping doesn't help: lightning is tall.) */
export function boltHits(s: Strike, feet: Vec3): boolean {
  return Math.hypot(feet.x - s.pos.x, feet.z - s.pos.z) < VOLT.strikeRadius && feet.y < s.pos.y + 4;
}
