// The whole game state and one fixed step of it. Pure logic: main.ts feeds it input,
// draws what it holds, and plays the events it reports.
import { FINALE, SKIP_AFTER } from './finale';
import { ALL_TOOLS, type ToolId } from './tools';
import { VERTEX, waveHits } from './vertex';
import { CHAMP, type Champ, type ChampKind, champSolids, createChamp, hitPart, onItsGround, resetChamp, stepChamp } from './champion';
import { MINI, type MinibossSpec, WALL, fieldPosts, inField as inMiniField, inMiniGround, insideField, wallBox, wallLanes, wavePlaces } from './miniboss';
import { type Blow, REACT, airborne, bodyFor, canDrop, ebbPoise, reeling, stepStagger, takeBlow } from './react';
import { BLADE, type BladeState, PARRY, createBlade, inCut, parrying, type SlashWave, stepBlade, trySweep, waveCuts } from './blade';
import { EDGE, bitHits, breakerReady, edgeCentre as edgeCentreOf, edgeParried, hitBit, islandLive, islandMid, islandOf, lineHits, lungeHits, ringCatches, slamHits, slashHits, throwBreaker, waveCatches } from './edge';
import { type SweepState, along, createSweep, resetSweep, stepSweep } from './sweep';
import { LOOSE, SLICE, type SliceNow, sliceAt, sliceCatches } from './slices';
import { FACE, type FaceCue, type Pod, createFace, popPod } from './face';
import { RAY, type RayCue, lastSunNear, popReflection, raySunned, sendLastSun } from './ray';
import { type MoverSpec, type Sight, WATCH, type SeenState, createSeen, hitWatcher, moverAt, stepSeen, turnMirror, watcherEye } from './watch';
import { LINE, type LinePull, SWING, clearLine, hookLock, lineTarget } from './line';
import { type Boss, VOLT, bossCentre, bossDef, bossRadius, bossTouches, boltHits, createBoss, damageBoss, startIntro, stepBoss, tangible } from './boss';
import { FOG, type FogCue, handSolid, hitHand, lightLantern, popShape } from './fog';
import { GLOW, type GlowCue, type GlowState, createGlow, drawnAt, lightLamp, popLure, resetGlow, stepGlow } from './glow';
import { HALL_FACE, HALL_HOUSE, HALL_NET, LEDGE, NORMAL, type NormalOut, type NormalWhat, breakLock, crushNormal, fallHeight, hallFloor, inBand, linedUp, locksLeft, turnNormal } from './normal';
import { type PlateState, type TipSpec, WEIGHT, type Weight, createPlate, createWeight, onPlate as pressing, resetWeight, stepWeight, turnPlate, turnWeight, weightSolid } from './weights';
import { type Grip, gripStep } from './boots';
import { COLLAPSE, type CollapseState, clipBox, createCollapse, pastFront, resetCollapse, stepCollapse } from './collapse';
import { type ClipDashState, createClipDash, ghosted, phasing, stepClipDash, tryClipDash } from './clipdash';
import { CLIP, type ClipOut, type ClipWhat, LAST, LAST_EDGE, RUN as SCRAPS, cageBox, clipReturn, handleLive, onIsland, shoveClip } from './clip';
import { SHEET, type Sheet, createSheet, cutBlock, resetSheet, shoveSheet, stepSheet } from './sheets';
import { type MeshCue, meshCentre, meshFloor, meshLoose } from './meshboss';
import { type ClothSpec, WEB, type WebCue, type WebState, clothHeight, createWeb, looseThreads, stepWeb, webPoints, webSurface, webWalls } from './web';
import { CULL, type CullCue, burstPicture, cullRidden, pictureAt } from './cull';
import { COSMOS, type CosmosState, createCosmos, rewindCosmos, stepCosmos } from './cosmos';
import { PANEL } from './panels';
import { FIELD_MIDDLE, VOID, type VoidOut, type VoidPhase, type VoidState, type VoidTile, breakAtOnce, createVoid, emptyVoidOut, inVoid, isVoidLevel, resetHall, stepBreak, stepVoid, tileSolid, tileUnder, zapHits } from './cullArena';
import { type PadState, type RoomState, SEAL, TURN, type Turn, applyTurn, createRoom, inRoomNow, padPivot, padTurn, quarterPoint, resetRoom, rotatePoint, startTurn, turnEase } from './turn';
import { type Box, type Vec3, bodyBox, boxesOverlap, moveAndCollide, rayVsBox, v3 } from './collision';
import { type Door, createDoor, doorSolid, stepDoor } from './doors';
import { RULES, type Rules, hitTakes } from './difficulty';
import { type Enemy, type EnemyShot, COLLECTOR, DRONE, EYE, HEAVY, MINE, TURNS, eyeOpen, heavyBeamFrom, heavyBeamHits, ringHits as heavyRingHits, contactDamage, splitPieces, WARP_IN, createEnemy, damageEnemy, rammed, recoil, stepEnemy, stepEnemyShot, touches } from './enemies';
import { HATCH, KIN_WALKS, hatchHits } from './kin';
import type { Block, Checkpoint, Level } from './level';
import { currentOn } from './level';
import { FULL, INSIDE, atLens, edgesLit, insideFloor, isEdge } from './cullFull';
import { type Pickup, healAmount, placedPickup, rollDrop, stepPickup, touchesPlayer } from './pickups';
import { type DriftSpec, driftAt } from './drift';
import { DEEP, type DeepCue, type DeepState, createDeep, resetDeep, stepDeep } from './deep';
import { SPRINGS, type SpringState, createSprings, resetSprings, stepSprings, throwOf } from './springs';
import { lineOfSight } from './enemies';
import { BALL, type BallCue, type BallState, type SeekCue, type SeekState, createBall, createSeek, hitBall, startSeek, stepBall, stepSeek } from './home';
import { RANGE, type RangeState, createRange, hitRange, startRange, stepRange, targetsLeft } from './range';
import { BOLTS, type Levels, NO_LEVELS, type TrackId, UPGRADE, type UpgradeId, boltValue, lifeAt, plated, powerAt, rollBolts, shellAt } from './upgrades';
import { PLAYER_BODY, SLIDE_BODY, type PlayerState, type StepEvents, TUNING, type Tuning, bodyOf, createPlayer, eyeHeight, lookDir, stepPlayer, wishDir } from './player';
import { type WatchState, createWatch, seesBox, stepWatch } from './culling';
import { BUBBLE, type BubbleBomb, createBubble, splashed, stepBubble } from './bubble';
import { type SparkRing, RING, createRing, ringMayHit, ringTouches, stepRing, throwRing } from './ring';
import { BLAST, CHARGE, type ChargeLevel, HEAT, type Hittable, SHOT, type Shot, aimFromMuzzle, assistTarget, castRay, createShot, stepShot } from './shots';
import { CRIT, type Lockable, OVERDRIVE, inSight, isCrit, pickLock, steer, toward } from './overdrive';
import { type Arsenal, MAX_ENERGY, type WeaponId, createArsenal, cycled, energyOf, neediest, spend } from './weapons';
import { DEPTH, depthAct, depthDive, depthHurt, depthImpact, depthTop, eyeAt, hatchOpen, lensAt, markHits, ringHits } from './depth';
import { type UnfoldCue, type UnfoldState, createUnfold, fellProp, flatInput, sectionAt, stepUnfold, unfolded } from './unfold';
import { FOCUS, LIGHT, type LightPath, TOSS, castLight, funnel, lightTouches, shotThrough } from './sorter';
import { CUBE, type Cube, type PortId, VIEWPORT, type Viewport, type ViewportState, aimViewport, beltUnder, createCube, createViewports, cubeBox, inField, onPlate, setViewport, stepCube, throughViewport } from './viewport';

export const MAX_HP = 28;

/** Tools bosses give in the sequel (src/game/tools.ts). */
export { ALL_TOOLS, type ToolId };
/** The use button reaches this far, and he has to be facing it within this angle (radians). */
const USE_REACH = 3.6;
const USE_ANGLE = 0.9;
/** Groups starting with this are cover on RAY's roof: its shots break them, and a retry brings them back. */
export const COVER = 'cover';
/** A room NORMAL tips over takes this long to go. */
const TIP_TIME = 0.9;
/** Groups starting with this are CLIP's walls (Mission 7): hidden until the trigger of the same name. */
export const CLIP_WALL = 'clipwall';
/** Far from anything: what enemy shots aim at while they go through you (the Clip Dash). */
const NOWHERE: Box = { min: { x: 0, y: -1e6, z: 0 }, max: { x: 0, y: -1e6, z: 0 } };
/** FACE's collectors (Mission 3): one this often, this many at a time, the first a little after you start. */
export const COLLECTORS = { every: 9, first: 7, maxAlive: 2, within: 50 };
/** Mission 3's shield cores: how many hits one takes to break, and how big it is to hit. */
/** Mission 3's power pylons: hits to bring one down (any hit's at least one), how big its crystal is to hit. */
export const CORE = { hp: 8, radius: 1.05, flash: 0.15 };
/** The Aegis Shell: armour over your health. Takes hits first; refills after `wait` without one. */
export const SHELL = { max: 8, wait: 3, refill: 4 };
export const PIT_DAMAGE = 7;
export const INVULN_TIME = 1.2; // after a hit, like the blinking in the 2D game

/**
 * A grind run (Level.grindRun): how fast the camera swings round behind you on a rail; what crashing through a
 * barrier costs; how long past its time a lane hop still steers; how far across (and down) the rail under you
 * draws you as you fall, and how hard; how far off straight ahead the Ray Line will look for a hook (a cosine).
 */
export const RUN = { follow: 5, followFight: 1.4, ahead: 12, crash: 6, hopLate: 0.35, magnet: 3.2, magnetDepth: 9, magnetPull: 5, hookCone: 0.5, markClear: 18, retry: 0.4, bend: { within: 4, over: 7, min: 14, pull: 7 } };
export const KNOCKBACK = { speed: 6, lift: 3.5, stun: 0.3 };
export const DEATH_TIME = 1.8;
export const CLEAR_TIME = 5; // the STAGE CLEAR moment before the stage starts over
export const VICTORY_TIME = 7; // after a boss: YOU GOT ... then STAGE CLEAR
const GOAL_REACH = 1.3;
const HEAL_TICK = 0.05; // health refills a bar at a time

/**
 * Third person: his cannon arm, from the right shoulder (this far out and below his eyes) to the
 * muzzle. Matches Ultraguy's model (public/models/hero.glb, VANGUARD, from art/blender/concepts/vanguard.py:
 * his broad frame puts his shoulder at 1.42 m, 0.29 m out).
 */
export const THIRD_ARM = { side: 0.29, below: 0.13, reach: 0.82 };

/** The arm's muzzle relative to the eye, in view space (x right, y up, -z forward). */
export const MUZZLE_OFFSET = v3(0.2, -0.2, -0.65);

import { FUEL, TOPPLE, type MiniSpec, miniFall, toppleTime } from './minicity';
import { DROPSHIP, type Dropship, createDropship, dropPoint, hitDropship, shipUp, stepDropship } from './dropship';
import { type Rocket, WALKER, type WalkerState, createWalker, launchRocket, steerRocket, stepBoost, stepSkate, stepWalker, tryDash, walkerHit } from './walker';
import { inGap, GRIND, type GrindState, type Rail, boostGrind, nearestOnRail, planHop, railAt, railHeading, railLength, stepGrind, tryCatch } from './grind';
import { type RunHazard, cullState, hazardHits } from './runHazards';
import { SPLINE, type SplineEvent, grindNodes, handleAt, handleUp, hitKnot, hitSplineHandle, knotAt, rodeThrough, splineHurt, splineRails, splineReturn, splineStrikes } from './spline';
import { GAZE, VANTAGE_VIEW, crossLoop, gazeWants, lookingAlong, onPad } from './vantage';
import { PENROSE, type PenroseCue, dashPenrose, inMagma, penroseCentre, penroseEye, penroseInReach, penroseMarkHits, strikeRadius, takePenrose } from './penrose';
import { FOLD, type Fold, type Glass, MODEL, type Model, type Toy, climbStair, createFold, createGlass, createModel, createToy, grabToy, holdToy, onMark, stepFold, stepGlass, stepModel, stepToy, toyAt, toyMid, watching } from './illusion';
import { AXES, SCALE, handlePos, handleRadius, handlesLeft, hitHandle, puntScale, scaleRingHits, type Axis, scaleHandleUp, moveScale, treadScale, type ScaleCue, type ScaleRing } from './scale';
import { EXPRESS, type Express, HAMMER, type Hammer, RATIO, type Resizing, SHRINK, STRETCH, type Stretch, type StretchKind, aimHammer, createExpress, createHammer, createStretch, expressBox, expressEngine, expressLive, hammerCatches, hitExpress, hitStretch, resizeAt, stepExpress, stepHammer, stepStretch, stretchHandle, stretchLive } from './proportion';

export interface SimInput {
  moveX: number;
  moveZ: number;
  jumpHeld: boolean;
  jumpPressed: boolean;
  firePressed: boolean;
  /** The Ultra Blast's button went down. */
  blastPressed?: boolean;
  /** The use button: talk to, or use, what's in front of him. */
  usePressed?: boolean;
  /** Fire is held down (the blaster fires automatically). */
  fireHeld?: boolean;
  /** True only on the step the slide key went down. */
  slidePressed?: boolean;
  /** ...and it's still down (Rivet's walker skates). */
  slideHeld?: boolean;
  /** Aiming (with the Viewport Gun, in the air: focus). */
  aimHeld?: boolean;
  /** The Edge Blade's button: pressed this step, and held. */
  meleePressed?: boolean;
  meleeHeld?: boolean;
  /** The Ray Line's button (G, middle mouse, pad LB). */
  linePressed?: boolean;
  /** OVERDRIVE's button (Z, pad D-pad up, the touch ULTRA button): when the meter's full, into overdrive. */
  ultraPressed?: boolean;
}

export type SimEvent =
  | { type: 'fire' }
  | { type: 'jump' }
  | { type: 'airJump'; at: Vec3 }
  | { type: 'land'; speed: number }
  | { type: 'shotWall'; at: Vec3 }
  /** A machine hit: how hard (`dmg`), a CRIT or not, and which one (`key`: hits on one add up on screen). */
  | { type: 'enemyHit'; at: Vec3; dmg?: number; crit?: boolean; key?: unknown }
  | { type: 'enemyKilled'; at: Vec3; kind: Enemy['kind']; crit?: boolean; big?: boolean }
  | { type: 'enemyFire'; at: Vec3 }
  | { type: 'enemyShotWall'; at: Vec3; look?: EnemyShot['look']; dir?: Vec3 }
  | { type: 'hurt'; amount: number; from?: Vec3 }
  | { type: 'pit' }
  /** Landed on the spikes at the bottom of a pit (as bad as falling). */
  | { type: 'spiked'; at: Vec3 }
  | { type: 'died'; at: Vec3 }
  | { type: 'respawned' }
  | { type: 'pickup'; at: Vec3; big: boolean; kind: Pickup['kind'] }
  /** The range: started from its board, a target broken (or glanced off armour), all done, out of time. */
  | { type: 'rangeStart'; n: number }
  | { type: 'rangeGo' }
  /** Caught by one of NORMAL's gravity bands (a lift, or one that pushes you along it). */
  | { type: 'drift'; at: Vec3; lift: boolean }
  /** Mission 3's deep: a kick or a jet, swimming; a skin let go; the flood, and LURE (src/game/deep.ts). */
  | { type: 'swim'; what: 'kick' | 'jet'; at: Vec3 }
  | { type: 'skin'; group: string; at: Vec3 }
  | { type: 'deep'; what: DeepCue; at: Vec3 }
  /** Mission 1's springs: a coil gave under you, and threw you (a big throw: from the beam); and VERTEX, on ahead:
   *  off it goes, down it comes (`heavy`: something breaks), a stomp and its shockwave; the sign starts to go, and is down. */
  | { type: 'coil'; what: 'press' | 'throw' | 'fling' | 'down'; at: Vec3 }
  | { type: 'chase'; what: 'hop' | 'land' | 'heavy' | 'stomp' | 'topple' | 'toppled'; at: Vec3 }
  | { type: 'rangeHit'; at: Vec3; left: number }
  | { type: 'rangeDone'; time: number }
  | { type: 'rangeOut' }
  /** Home (src/game/home.ts): hide and seek with Pip (`at`: where it is, or was), and the beach ball. */
  | { type: 'seek'; cue: SeekCue | 'start'; at: Vec3; found: number; time: number }
  | { type: 'ball'; cue: BallCue['what']; n: number; at: Vec3 }
  /** Bolts picked up (or a boss's pile): for Rivet's bench. */
  | { type: 'boltsGot'; n: number; at: Vec3 }
  | { type: 'checkpoint' }
  | { type: 'cleared' }
  | { type: 'doorOpening'; index: number }
  | { type: 'doorClosing'; index: number }
  | { type: 'doorLocked'; index: number }
  | { type: 'stageClear' }
  /** Rivet's walker's stomp (or a dive coming down): where, and how far its shock reaches (what it hits). */
  | { type: 'stomp'; at: Vec3; radius: number; heavy: boolean }
  | { type: 'crushed'; at: Vec3; n: number }
  | { type: 'grindStart'; at: Vec3; laid: boolean }
  | { type: 'grindBoost'; at: Vec3 }
  | { type: 'swingStart'; at: Vec3 }
  | { type: 'grindEnd'; at: Vec3; time: number; jumped: boolean }
  /** A lane hop (a grind run): off this rail across to another. */
  | { type: 'railHop'; at: Vec3; to: Vec3 }
  /** Crashed through a barrier on a rail. */
  | { type: 'railCrash'; at: Vec3 }
  /** A grind run: an oncoming train set off down its rail at you; a rail ahead started flickering out. */
  | { type: 'trainComing'; at: Vec3 }
  | { type: 'railCulling'; at: Vec3 }
  | { type: 'nodeBroken'; at: Vec3; left: number }
  /** SPLINE did something (src/game/spline.ts SplineEvent); one of its handles, or a knot, was shot (or shot off). */
  | { type: 'spline'; what: SplineEvent; at: Vec3 }
  | { type: 'splineShot'; what: 'handle' | 'knot'; at: Vec3; off: boolean }
  | { type: 'vantagePad'; index: number }
  | { type: 'vantageAligned'; index: number; at: Vec3 }
  | { type: 'looped'; n: number }
  | { type: 'loopThrough'; index: number }
  | { type: 'vantageWhole'; whole: boolean }
  /** VANTAGE: in bits, together, the floor gone, backing off, small enough, in your hand, thrown down. */
  | { type: 'vantageCue'; what: PenroseCue; at: Vec3 }
  /** Something that's as big as it looks: picked up, put down, landed, back home, too big from here, on its mark (or too light). */
  | { type: 'toy'; what: 'grab' | 'drop' | 'land' | 'lost' | 'tooBig' | 'nowhere' | 'set' | 'light'; at: Vec3; size: number }
  /** A mannequin: it woke, a footfall, it's got you, it's posed on its mark; the gate they open. */
  | { type: 'model'; what: 'woke' | 'step' | 'touch' | 'set' | 'gate' | 'still'; at: Vec3 }
  /** The endless stair carried you round again (n times), or let you out. */
  | { type: 'stair'; n: number; out: boolean }
  /** The glass has started; a stone's come, or gone. */
  | { type: 'glass'; what: 'start' | 'on' | 'off' | 'end'; at: Vec3 }
  /** The fold: it's started; a piece has gone; a strike's aimed, fallen, hit you. */
  | { type: 'fold'; what: 'start' | 'piece' | 'aim' | 'fell' | 'hit' | 'end'; at: Vec3 }
  | { type: 'vantageTurned'; at: Vec3 }
  /** A tile of its court knocked out; something of yours thrown down. */
  | { type: 'tileOut'; at: Vec3 }
  | { type: 'whooshed'; at: Vec3 }
  | { type: 'scaleSlam'; at: Vec3 }
  | { type: 'scaleShrink'; at: Vec3; left: number }
  | { type: 'scaleGrow'; at: Vec3 }
  | { type: 'scaleDash'; at: Vec3 }
  | { type: 'handleHit'; at: Vec3; axis: Axis }
  // A watched (or shy) stone came or went
  | { type: 'gazeStone'; on: boolean; shy: boolean; at: Vec3 }
  // Where VANTAGE's beam fell, the stone's melted to magma; you stood in it
  | { type: 'magma'; at: Vec3 }
  | { type: 'magmaBurn'; at: Vec3 }
  // Rivet's walker: its boosters cut in, a dash, a dive (and what it came down on), its rockets
  | { type: 'walkerBoost'; at: Vec3 }
  | { type: 'walkerDash'; at: Vec3 }
  /** Boosting (or skating) into a machine. */
  | { type: 'walkerRam'; at: Vec3 }
  | { type: 'walkerDive'; at: Vec3 }
  | { type: 'diveHit'; at: Vec3 }
  | { type: 'rocketLaunch'; at: Vec3; side: number }
  | { type: 'rocketBlast'; at: Vec3 }
  /** SCALE, small, knocked flying by the walker coming down on it. */
  | { type: 'stretch'; what: 'hit' | 'out' | 'squash' | 'jam' | 'warn' | 'press' | 'shut' | 'pulled'; kind: StretchKind; axis: Axis; at: Vec3 }
  | { type: 'express'; what: 'warn' | 'go' | 'hit' | 'wreck'; at: Vec3 }
  | { type: 'hammer'; what: 'aim' | 'land'; axis: Axis; at: Vec3 }
  | { type: 'resize'; what: Resizing['what']; done: boolean; at: Vec3 }
  | { type: 'growHandle'; at: Vec3 }
  | { type: 'scaleCue'; what: ScaleCue; at: Vec3; axis?: Axis }
  | { type: 'scalePunted'; at: Vec3 }
  /** The walker's shell bursts: where, and the things it arcs to. */
  | { type: 'shellBurst'; at: Vec3; arcs: Vec3[] }
  /** The walker's beam: picked something up (its group is 'lifted' off the town), thrown it, it's landed. */
  | { type: 'lifted'; group: string }
  | { type: 'grabbed'; at: Vec3; kind: string }
  | { type: 'thrown'; at: Vec3 }
  | { type: 'smashed'; at: Vec3; colour: string; kind: string }
  /** CULL's drop-ships: one coming in (the `n`th this life), beaming one down, shot down, crashed. */
  | { type: 'dropshipIn'; at: Vec3; n: number }
  | { type: 'shipDrop'; from: Vec3; at: Vec3 }
  | { type: 'dropshipDown'; at: Vec3 }
  | { type: 'dropshipCrash'; at: Vec3 }
  | { type: 'handleBroke'; at: Vec3; axis: Axis; left: number }
  | { type: 'restarted' }
  /** The STAGE CLEAR moment is over (when `restartAfterClear` is off): time to leave the stage. */
  | { type: 'stageDone' }
  | { type: 'bossIntro'; name: string }
  | { type: 'bossHit'; at: Vec3; weak: boolean; dmg?: number }
  /** A hit that did nothing (armour, a shut lens, between hits): `dir` the shot's way, `power` its damage. */
  | { type: 'deflected'; at: Vec3; dir?: Vec3; power?: number }
  | { type: 'bossDefeated'; at: Vec3; name: string; boss: Boss['kind'] }
  | { type: 'strikeMarked'; at: Vec3 }
  | { type: 'bolt'; at: Vec3 }
  | { type: 'weaponGot'; id: WeaponId }
  | { type: 'toolGot'; id: ToolId }
  /** VERTEX: hit the floor; a shockwave set off; round all four walls (at two thirds); you stood still too
   *  long, and it's coming for you. */
  | { type: 'vertexLand'; at: Vec3 }
  | { type: 'vertexWave'; at: Vec3 }
  | { type: 'vertexPinball'; at: Vec3 }
  | { type: 'vertexCamp'; at: Vec3 }
  /** VERTEX: its shell opened (stuck, dizzy, knocked down); a ricochet's line went down; it went; it came
   *  off a wall; a full charge knocked it out of the air; its flare (three waves) started. */
  | { type: 'vertexOpen'; at: Vec3 }
  | { type: 'vertexAim'; at: Vec3 }
  | { type: 'vertexLaunch'; at: Vec3 }
  | { type: 'vertexRebound'; at: Vec3 }
  | { type: 'vertexKnocked'; at: Vec3 }
  | { type: 'vertexFlare'; at: Vec3 }
  | { type: 'weaponSwitched'; id: WeaponId }
  | { type: 'noEnergy' }
  | { type: 'ringUp' }
  | { type: 'ringThrown' }
  | { type: 'ringGone'; at: Vec3 }
  | { type: 'blocked'; at: Vec3 }
  | { type: 'chargeShot'; level: ChargeLevel }
  /** The blaster: overheated (locked out), and cooled back down; the Ultra Blast ready again, or not yet. */
  | { type: 'overheat' }
  | { type: 'vented' }
  /** OVERDRIVE: the meter's full; it's on; it's locked on to something (new); it's over. */
  | { type: 'ultraReady' }
  | { type: 'overdrive' }
  | { type: 'locked'; at: Vec3 }
  | { type: 'overdriveEnd' }
  | { type: 'blastReady' }
  | { type: 'blastWait' }
  | { type: 'slide' }
  | { type: 'splash'; at: Vec3 }
  | { type: 'bubbleBurst'; at: Vec3 }
  /** A story trigger fired (see src/story/). */
  | { type: 'trigger'; id: string }
  /** A cull group was deleted from the world. */
  | { type: 'culled'; group: string; boxes: Box[] }
  /** A deleted group is back (VERTEX's floor, when you try the fight again). */
  | { type: 'restored'; group: string }
  /** Picked up one of the Creator's developer notes. */
  | { type: 'note'; id: string }
  /** Used something (talked to Rivet, the mission table...). */
  | { type: 'interact'; id: string }
  /** Mission 3: a shield core shot (and how many hits it has left); shot to pieces; a collector got one first. */
  | { type: 'coreHit'; at: Vec3; left: number }
  | { type: 'coreBroken'; at: Vec3; broken: number; total: number; index: number }
  | { type: 'coreLost'; at: Vec3; lost: number }
  /** FACE: a panel took a hit, broke, or a pulse went out along the floor. */
  | { type: 'panelHit'; at: Vec3 }
  | { type: 'panelBroke'; at: Vec3 }
  | { type: 'facePulse'; at: Vec3 }
  /** FACE: pods launched (to there), latched on, about to fire, popped; it fortified (anchors out); its
   *  anchors are all down and its shell burst; its scan's line went down, it started sweeping, it caught you. */
  | { type: 'podLaunch'; from: Vec3; to: Vec3 }
  | { type: 'podLatched'; at: Vec3 }
  | { type: 'podAim'; at: Vec3 }
  | { type: 'podPopped'; at: Vec3; anchor: boolean; left: number }
  | { type: 'faceFortify'; at: Vec3 }
  | { type: 'faceBurst'; at: Vec3 }
  | { type: 'faceScan'; at: Vec3 }
  | { type: 'faceSweep'; at: Vec3 }
  | { type: 'faceScanHit'; at: Vec3 }
  | { type: 'faceCue'; what: FaceCue; at: Vec3 }
  /** The Aegis Shell took (some of) a hit; it's full again. */
  | { type: 'shellHit'; amount: number; broke: boolean }
  | { type: 'shellFull' }
  /** Being seen (RAY's tower: src/game/watch.ts): half seen; they've lost you; caught (a shot down the light). */
  | { type: 'spotted'; at: Vec3 }
  | { type: 'unseen' }
  | { type: 'snipe'; from: Vec3; to: Vec3; hit: boolean }
  /** Its great eye: about to open (and each tick of it), open, shut. A watcher heard you; took a hit on its shutter;
   *  broke (the beam's doing?). A fuse blew; its lamps are back. A mirror turned; the beam's in its cell; it burnt you. */
  | { type: 'greatEye'; what: 'warn' | 'tick' | 'open' | 'shut'; at: Vec3 }
  | { type: 'watcherHeard'; at: Vec3 }
  | { type: 'watcherBroke'; at: Vec3; burnt: boolean }
  | { type: 'fuseOut'; at: Vec3; fuse: number }
  | { type: 'fuseBack'; at: Vec3; fuse: number }
  | { type: 'mirrorTurned'; at: Vec3; i: number }
  | { type: 'beamHome'; at: Vec3 }
  | { type: 'beamBurn'; at: Vec3 }
  /** A checkpoint reached without being caught since the last. */
  | { type: 'ghost'; at: Vec3 }
  /** RAY did something (src/game/ray.ts). */
  | { type: 'ray'; what: RayCue; at: Vec3 }
  | { type: 'pipBeep'; at: Vec3; urgent: boolean; dim: boolean }
  | { type: 'fog'; what: FogCue; at: Vec3 }
  /** FOG's marsh: lanterns, embers, lures, the dark, the chase (src/game/glow.ts). */
  | { type: 'glow'; what: GlowCue; at: Vec3 }
  /** FOG: a lantern lit (how many are now). */
  | { type: 'lanternLit'; at: Vec3; lit: number }
  /** The Ray Line: fired at an anchor (pulling you) or a machine (yanking it); let go. */
  | { type: 'lineFired'; from: Vec3; to: Vec3; yank: boolean; miss?: boolean }
  | { type: 'lineEnd' }
  /** A barricade was shot down (its group is gone). */
  | { type: 'broken'; group: string; at: Vec3; boxes: Box[]; fall?: { x: number; z: number } }
  /** SCALE's town: a toppled tower (or crane) has landed, `len` long the way it went; a fuel tank's gone up. */
  | { type: 'toppled'; at: Vec3; dir: { x: number; z: number }; len: number; n: number }
  | { type: 'fuelBoom'; at: Vec3 }
  /** A group taken away without a trace (the Hauler's ramp, until it's down). */
  | { type: 'hidden'; group: string }
  /** Shots knocked a chip off a barricade. */
  | { type: 'chipped'; at: Vec3 }
  /** The cut (Mission 2): it's coming; the next section's trembling (about to go); sections gone. */
  | { type: 'sweepStart' }
  | { type: 'sweepWarn'; groups: string[] }
  | { type: 'sweepGone'; groups: string[] }
  /** Sliced through, and falling (a section of the city, a loose slab, the rim of the square). */
  | { type: 'cut'; group: string; boxes: Block[] }
  /** A loose slab's taken your weight: it's about to go. */
  | { type: 'looseShake'; group: string; at: Vec3 }
  /** One of EDGE's cuts across the way lands (where; whether it runs down it). */
  | { type: 'slice'; at: Vec3; runs: boolean }
  /** RAY's light caught you: the machines sleeping nearby woke (`woke`: where they are). */
  | { type: 'alarm'; at: Vec3; woke: Vec3[] }
  /** RAY is aiming at the bridge (Mission 4). */
  /** New enemies joined (the bridge's waves): the meshes need building again. */
  | { type: 'spawned'; at: Vec3 }
  /** The miniboss (src/game/miniboss.ts): its field up (you walked in), a wave warping in (`n` of `of`), all cleared. */
  | { type: 'miniStart'; name: string; at: Vec3 }
  | { type: 'miniWave'; n: number; of: number; at: Vec3 }
  | { type: 'miniDone'; name: string; at: Vec3 }
  /** A champion (src/game/champion.ts): start, dead, done, left, or something it did. */
  | { type: 'champ'; what: string; kind: ChampKind; at: Vec3 }
  /** A wall machine's eye: opening (its lane warns), its lane burning, shut. */
  | { type: 'wallEye'; what: 'open' | 'beam' | 'shut'; at: Vec3; lane: number }
  /** A wall machine, beaten: it comes down. */
  | { type: 'wallDown'; at: Vec3 }
  /** A splitter broke in two (the pieces are new enemies: the meshes need building again). */
  | { type: 'split'; at: Vec3 }
  /** A bomber's bomb burst. */
  | { type: 'bombBoom'; at: Vec3 }
  /** EDGE: a slash, a flung wave, the bridge cut. A shot glanced off his guard. */
  | { type: 'edgeSlash'; at: Vec3; combo: number; yaw: number }
  | { type: 'edgeWave'; at: Vec3; low: boolean }
  | { type: 'edgeLunge'; at: Vec3 }
  | { type: 'edgeLeap'; at: Vec3 }
  | { type: 'edgeSlam'; at: Vec3 }
  | { type: 'edgeBroke'; at: Vec3 }
  | { type: 'edgePhase'; at: Vec3 }
  /** EDGE: a feint; a dash in; his counter stance, and the riposte; an afterimage's line, and its cut. */
  | { type: 'edgeFeint'; at: Vec3 }
  | { type: 'edgeDash'; at: Vec3 }
  | { type: 'edgeCounter'; at: Vec3 }
  | { type: 'edgeRiposte'; at: Vec3 }
  /** EDGE's read you: this line leads you. His grid lights up; a set of it cuts. His bits go up; one flies. */
  | { type: 'edgeRead'; at: Vec3 }
  | { type: 'edgeGrid'; at: Vec3 }
  | { type: 'edgeGridCut'; at: Vec3 }
  | { type: 'edgeBits'; at: Vec3 }
  | { type: 'bitFly'; at: Vec3 }
  | { type: 'bitBroke'; at: Vec3 }
  /** He plugs himself in to mend. The current goes through him; he's up again. He hops off an island. */
  | { type: 'edgeSiphon'; at: Vec3 }
  | { type: 'edgeShorted'; at: Vec3; damage: number; pylon: number; breaker: boolean }
  | { type: 'edgeReboot'; at: Vec3 }
  | { type: 'edgeEvaded'; at: Vec3 }
  /** Half health: he shuts down; then the horizon goes, and the square's in four. The cinematic: the roof slides. */
  | { type: 'edgeDown'; at: Vec3 }
  | { type: 'edgeSplit'; at: Vec3 }
  | { type: 'edgeRoof'; at: Vec3 }
  /** A pylon: its breaker thrown (its island's about to go live); live; dead till it's charged; charged again. */
  | { type: 'breaker'; pylon: number; at: Vec3 }
  | { type: 'breakerDead'; pylon: number; at: Vec3 }
  | { type: 'islandLive'; pylon: number; at: Vec3; onYou: boolean }
  | { type: 'pylonLive'; pylon: number; at: Vec3 }
  | { type: 'guarded'; at: Vec3; dir?: Vec3; power?: number; shield?: boolean }
  /** The Edge Blade: a cut (0-2 of the combo), a lunge, a hit with it, a shot sent back. */
  | { type: 'swing'; combo: number }
  | { type: 'slashWave'; at: Vec3; yaw: number }
  | { type: 'slashWaveEnd'; at: Vec3; wall: boolean }
  | { type: 'lunge' }
  | { type: 'bladeHit'; at: Vec3 }
  /** The Edge Blade has rested after a string of cuts, and can cut again. */
  | { type: 'bladeReady' }
  /** A sword dash: the blade pressed mid-slide or mid-dash (it parries all round, and cuts what you pass). */
  | { type: 'swordDash' }
  | { type: 'parried'; at: Vec3; back?: boolean }
  /** A machine's hit reactions (src/game/react.ts): reeled (its attack lost), launched up, kept up (a juggle),
   *  knocked into a wall (pinned), spiked into the floor. */
  | { type: 'staggered'; at: Vec3; key: unknown }
  /** A heavy (src/game/enemies.ts HEAVY): its eye burning (aim), its beam starting, its fists going up, the slam. */
  /** One of the stages' own machines (src/game/kin.ts): what it did. */
  | { type: 'kin'; kind: Enemy['kind']; what: string; at: Vec3 }
  | { type: 'heavy'; what: 'aim' | 'sweep' | 'lift' | 'slam'; at: Vec3 }
  | { type: 'launched'; at: Vec3 }
  /** A drone in your sights jinked aside. */
  | { type: 'dodged'; at: Vec3 }
  | { type: 'juggled'; at: Vec3 }
  | { type: 'pinned'; at: Vec3 }
  | { type: 'slammed'; at: Vec3 }
  /** Mission 6: a switch was shot; a room started turning, and finished. `byYou`: a switch, not NORMAL. */
  | { type: 'switchHit'; at: Vec3 }
  | { type: 'turnStart'; room: string; byYou: boolean; pad?: boolean }
  | { type: 'turnEnd'; room: string; pad?: boolean }
  /** MESH (in NORMAL's form): a spike mark; spikes up. NORMAL: a band's warning (its strip lit, at `at`, down to be `dir`), and its pull; a volley; down from
   *  a slam (the floor ripples); its base's core shot (it topples); it got up, or its core closed unshot.
   *  Half beaten: up the wall (the Boots fall out of it, at `boots`); clamped on. You picked up the Boots. */
  | { type: 'spikeMarked'; at: Vec3 }
  | { type: 'spikes'; at: Vec3 }
  | { type: 'normal'; what: NormalWhat | 'crushed' | 'lock' | 'lockHit' | 'lockShut' | 'rock' | 'gone'; at: Vec3; dir?: Vec3; left?: number }
  | { type: 'weight'; what: 'warn' | 'let' | 'thud' | 'smash' | 'hit' | 'plate' | 'gate'; at: Vec3; speed?: number; boxes?: Box[] }
  | { type: 'tipping'; room: string; now: boolean }
  | { type: 'bootsGot'; at: Vec3 }
  /** A seeker mine blew up. */
  | { type: 'mineBoom'; at: Vec3 }
  /** The Gravity Boots took hold (climbing a wall, or hanging from a ceiling). */
  | { type: 'grip'; how: 'climb' | 'hang' }
  /** The Clip Dash: off (in mid-air). */
  | { type: 'clipDash'; at: Vec3 }
  /** Mission 7: the world's edge started collapsing; it caught you. CLIP put a wall up. */
  | { type: 'collapseStart' }
  /** The Prologue: the page folds, the street comes up, the painted one comes down, a shutter's up. */
  | ({ type: 'unfold' } & UnfoldCue)
  | { type: 'caught' }
  | { type: 'clipWall'; group: string; at: Vec3 }
  /** CLIP: it flickered out, came back (and MESH, as it); what else it did (src/game/clip.ts). */
  | { type: 'clipFlicker'; at: Vec3; out: boolean }
  | { type: 'clip'; what: ClipWhat | 'pop'; at: Vec3 }
  /** One of its sheets, shoved by its handle; or gone as far as it goes. */
  | { type: 'sheet'; what: 'shove' | 'end'; at: Vec3 }
  /** MESH: it changed into another lieutenant; landed from a hop (a shockwave); RAY's beam fired. */
  | { type: 'mesh'; what: MeshCue; at: Vec3 }
  /** The wire (Mission 8): points lit, faces filled and undone, threads pulled, the sheet and what's under it. */
  | { type: 'web'; what: WebCue; at: Vec3 }
  /** A boss fight started: the machines still about left (so nothing wanders into the arena). */
  | { type: 'arenaCleared'; n: number }
  /** MESH: EDGE's line drawn on the floor, and the lunge down it; NORMAL's dive landing; a row of floor up. */
  /** MESH tore open (a shard hanging out), stitched itself back up, or had a shard ripped out (by the Ray Line or a full charge). */
  /** MESH's cinematic: a trophy torn off the wall; it's woven whole. */
  | { type: 'tileZapMarked'; at: Vec3 }
  /** The Viewport Gun: a viewport put up (or a shot that didn't take), you or a cube through one. */
  | { type: 'viewportPlaced'; id: PortId; port: Viewport }
  | { type: 'viewportFizzle'; id: PortId; at: Vec3 | null }
  | { type: 'viewportThrough'; from: PortId; at: Vec3; speed: number }
  | { type: 'viewportsCleared' }
  | { type: 'cubeGrab'; at: Vec3 }
  | { type: 'cubeDrop'; at: Vec3 }
  | { type: 'cubeThrough'; at: Vec3 }
  | { type: 'cubeLand'; at: Vec3; speed: number }
  | { type: 'cubeLost'; at: Vec3 }
  | { type: 'plateDown'; at: Vec3; gate: string }
  /** The Depth Works: a gate opened (all its plates down) or shut; a scrub field wiped your viewports, or took a cube back. */
  | { type: 'gateOpen'; gate: string; at: Vec3 }
  | { type: 'gateShut'; gate: string; at: Vec3 }
  | { type: 'fieldScrub'; at: Vec3 }
  /** DEPTH threw you off its top. */
  | { type: 'depthShrug'; at: Vec3; slow?: boolean }
  /** DEPTH's light: the line on you; it burns; its own lens has had enough of it. You, down through its top. */
  | { type: 'depthLight'; what: 'aim' | 'lit' | 'fed'; at: Vec3 }
  | { type: 'depthDived'; at: Vec3 }
  /** The Depth Works' tricks (src/game/sorter.ts): a machine's shot sent back, a machine dropped through and down, an
   *  eye opened, a room's guards all gone, the light on you, focus on. */
  | { type: 'sorter'; what: 'returned' | 'tossed' | 'crashed' | 'eye' | 'guards' | 'burnt' | 'focus' | 'gone'; at: Vec3 }
  | { type: 'cubeScrubbed'; at: Vec3; home: Vec3 }
  | { type: 'plateUp'; at: Vec3; gate: string }
  /** A new cube out of a chute (DEPTH's hall). */
  | { type: 'cubeChute'; at: Vec3 }
  /** DEPTH: winding up, a ring out, a spot marked, a column down on it, its hatch open or shut, your viewports
   *  flushed; a cube on its open hatch (a hit), or off its armour. */
  | { type: 'depthWindup'; at: Vec3 }
  | { type: 'depthRing'; at: Vec3 }
  | { type: 'depthMarked'; at: Vec3 }
  | { type: 'depthColumn'; at: Vec3 }
  | { type: 'depthOpened'; at: Vec3; hatch: number }
  | { type: 'depthShut'; at: Vec3 }
  | { type: 'depthFlush'; at: Vec3 }
  | { type: 'depthHit'; at: Vec3; left: number }
  | { type: 'depthClang'; at: Vec3; slow: boolean }
  /** DEPTH's cinematic: a plate stacked, its armour shut, its eye open, you sorted. */
  | { type: 'depthPlate'; at: Vec3; i: number }
  | { type: 'depthLid'; at: Vec3 }
  | { type: 'depthEye'; at: Vec3 }
  | { type: 'depthSorted'; at: Vec3 }
  /** DEPTH broken: its armour burst off, a plate thrown off, the last of it down. */
  | { type: 'depthBurst'; at: Vec3 }
  | { type: 'depthShed'; at: Vec3; i: number }
  | { type: 'depthDown'; at: Vec3 }
  | { type: 'tileZapped'; at: Vec3 }
  | { type: 'tileZapHit'; at: Vec3 }
  /** CULL: looked at and gone; back (behind you); winding up a volley or a strike; caught mid-strike; Pip's beep; its strike. */
  /** CULL: Pip's net caught it; it tore free; netted, it lashes out (the warning, then the shots). */
  /** CULL's arena: a tile flickering (about to go), gone, back; dropped for good as the floor broke; a line
   *  of tiles starting to slide; the floor cracking apart (the cinematic); the last ring forming. */
  | { type: 'tileWarn'; at: Vec3 }
  | { type: 'tileGone'; at: Vec3 }
  | { type: 'tileBack'; at: Vec3 }
  | { type: 'tileDropped'; at: Vec3 }
  | { type: 'tileShift'; at: Vec3 }
  | { type: 'floorCracked'; at: Vec3 }
  | { type: 'ringFormed'; at: Vec3 }
  /** CULL, beaten the first time, rises (its transformation starts); its beats; its final form is on. */
  | { type: 'cullRises'; at: Vec3 }
  | { type: 'cullBeat'; at: Vec3; beat: 'cores' | 'unfold' | 'open' }
  | { type: 'fullView'; at: Vec3 }
  /** FULL VIEW: you came into its frame; it captured you; you rode its edge into its lens. */
  | { type: 'cullFramed'; at: Vec3 }
  | { type: 'cullCaptured'; at: Vec3 }
  | { type: 'lensHit'; at: Vec3; left: number }
  /** CULL called up a hollow. */
  | { type: 'hollowCalled'; at: Vec3 }
  /** FULL VIEW plays back one of its lieutenants (its ghost, where); VOLT's bolts or VERTEX's slam came down. */
  | { type: 'cullEcho'; at: Vec3; kind: 'depth' | 'edge' | 'vertex' }
  | { type: 'echoStrike'; at: Vec3; kind: 'depth' | 'edge' | 'vertex' }
  /** Down to its last: the stare. Your eyes came onto its lens, went off it; it jinked. */
  /** CULL's fight, a thing at a time (src/game/cull.ts CullCue); one of its panels caught you; its iris. */
  | { type: 'cull'; what: CullCue | 'panelHit' | 'iris' | 'irisWarn' | 'inside'; at: Vec3 }
  /** The set being struck (src/game/cosmos.ts). */
  | { type: 'cosmos'; what: 'panel' | 'by' | 'hit' | 'rolling' | 'arrived' | 'warn' | 'open' | 'out' | 'burnt' | 'light' | 'heavy' | 'span'; at: Vec3 };

export class Sim {
  player: PlayerState;
  enemies: Enemy[] = [];
  shots: Shot[] = [];
  enemyShots: EnemyShot[] = [];
  /** A broken splitter's pieces, joining at the next step (so hit indices this step stay right). */
  private pieces: Enemy[] = [];
  pickups: Pickup[] = [];
  /** The range's targets and clock, if this place has one (src/game/range.ts). */
  readonly range: RangeState | null;
  /** Hide and seek with Pip, and the beach ball, at home (src/game/home.ts). */
  readonly seek: SeekState | null;
  readonly ball: BallState | null;
  /** The gravity band you're in (Mission 6), if any. */
  drift: DriftSpec | null = null;
  /** Mission 1: the coils, VERTEX leading you on, its shockwaves (src/game/springs.ts). */
  springs: SpringState | null = null;
  /** Mission 3: the caves (src/game/deep.ts), and all the water there is now (the flood's too). */
  deep: DeepState | null = null;
  water: Box[] = [];
  /** Rivet's upgrades, fitted (src/game/upgrades.ts). */
  readonly upgrades: Set<UpgradeId>;
  /** Machines drop bolts (the story). */
  private readonly boltDrops: boolean;
  /** The player's movement, with the High Kick' higher double jump if fitted. */
  private tuning: Tuning = TUNING;
  doors: Door[] = [];
  boss: Boss | null = null;
  ring: SparkRing | null = null;
  bubbles: BubbleBomb[] = [];
  arsenal: Arsenal;
  hp = MAX_HP;
  /** What Rivet's levelled up (src/game/upgrades.ts): more life, more shell, a harder hit. */
  levels: Levels = { ...NO_LEVELS };
  get maxHp(): number { return lifeAt(this.levels.armour, MAX_HP); }
  get maxShell(): number { return shellAt(this.levels.shield, SHELL.max); }
  get power(): number { return powerAt(this.levels.damage) * this.rules.dealt; }
  /** How hard it is (src/game/difficulty.ts): the file's, and it can change as you play. */
  rules: Rules = RULES.normal;
  /** Health still to tick in from capsules. */
  healing = 0;
  invuln = 0;
  /** >0 while the death sequence plays. */
  dying = 0;
  /** >0 while STAGE CLEAR shows. */
  winning = 0;
  checkpoint: Checkpoint;
  time = 0;
  /** Reported since the last drain(). */
  events: SimEvent[] = [];
  private fireCooldown = 0;
  /** Third-person view: shots come from Ultraguy's arm and aim along the camera's line. */
  thirdPerson = false;
  /** Where the third-person camera is (set by main each frame). */
  viewOrigin: Vec3 | null = null;
  /** After STAGE CLEAR: start the stage over (true), or report 'stageDone' and stop (false). */
  restartAfterClear = true;
  /** The stage is over and the game has moved on: nothing steps any more. */
  finished = false;
  /** Aim assist (phones): radians off the crosshair a target can be and still pull your shots. 0 = off. */
  aimAssist = 0;
  /** OVERDRIVE's meter, 0..1 (full: ready); seconds of it left while it's on; what it's locked on to. */
  ultra = 0;
  overdrive = 0;
  lock: Lockable | null = null;
  private lockLost = 0;
  /** The blaster's heat, 0..1; overheated (locked out till it's cooled all the way). */
  heat = 0;
  overheated = false;
  /** Seconds since the last bolt (it starts cooling a moment after). */
  private sinceBolt = 0;
  /** Seconds till the Ultra Blast can fire again. */
  blastWait = 0;
  private healTimer = 0;
  private cleared = false;
  private solidsNow: Box[] = [];
  /** Tools he has (the Vertex Boots give the double jump). */
  readonly tools: Set<ToolId>;
  /** Watched ground's state, by block. */
  readonly watch = new Map<Block, WatchState>();
  /** Cull groups deleted from the world. */
  readonly culled = new Set<string>();
  /** Groups to delete the moment nobody's looking at them. */
  private readonly cullPending = new Set<string>();
  /** Story triggers already fired. */
  readonly fired = new Set<string>();
  /** Developer notes picked up (here or in an earlier play). */
  readonly notesTaken: Set<string>;
  /** Characters who aren't here right now (Pip, taken by the fog): nothing to talk to. */
  readonly away = new Set<string>();
  /** What the use button would use right now (null: nothing in reach). */
  useTarget: string | null = null;
  /** The Viewport Gun's viewports (Mission 8; null: you've the blaster), cubes, and which plates are down. */
  viewports: ViewportState | null = null;
  cubes: Cube[] = [];
  plateDown: boolean[] = [];
  /** The sorting light's paths now, how charged each eye is, gates an eye or a cleared room has opened for good. */
  lights: LightPath[] = [];
  eyes: number[] = [];
  readonly openGates = new Set<string>();
  /** Focus: seconds left, and whether it's on. */
  focus: { left: number; on: boolean } = { left: FOCUS.time, on: false };
  private burnWait = 0;
  /** How hard you last came down. */
  private landed = 0;
  /** Plates that latch, once pressed: their gates stay open. */
  private latched = new Set<number>();
  /** CULL's sweep, on a level deleted behind you on the clock (Mission 2). */
  sweep: SweepState | null = null;
  /** Barricades' health, by group. */
  readonly barricades = new Map<string, number>();
  /** The Edge Blade. */
  readonly blade: BladeState = createBlade();
  /** The third cut's waves of light, in flight (src/render/slashWave.ts draws them); and the next, about to go. */
  readonly slashWaves: SlashWave[] = [];
  private waveIn = 0;
  /** The Ray Line, while it's pulling you. */
  line: LinePull | null = null;
  lineCooldown = 0;
  /**
   * Mission 3's shield cores: still lying there, shot to pieces (FACE can't have it), or taken by FACE. Breaking
   * them is up to you: any left can be taken, and each one taken thickens its shell. (Kept through a retry.)
   */
  readonly cores: { pos: Vec3; base: Vec3; state: 'here' | 'broken' | 'lost'; hp: number; flash: number }[];
  private collectorTimer: number = COLLECTORS.first;
  /** The Aegis Shell's armour, and seconds until it starts refilling. */
  shell = 0;
  private shellWait = 0;
  private shellTick = 0;
  /** Turning rooms (Mission 6): their boxes, switches and turns so far. */
  readonly rooms: RoomState[] = [];
  /** A room turning now with you (and NORMAL) inside: where you were when it started. */
  private carry: { room: RoomState; chest: Vec3 | null; byYou: boolean; pad?: { from: Vec3; to: Vec3; tip?: boolean } } | null = null;
  /** NORMAL's weights, their plates, and the rooms it tips (src/game/weights.ts). */
  readonly weights: Weight[] = [];
  readonly plates: PlateState[] = [];
  private readonly tips: { spec: TipSpec; t: number; done: boolean }[] = [];
  /** NORMAL's hall: the Gravity Boots, dropped on the floor (half beaten), till you pick them up. */
  boots: Vec3 | null = null;
  /** What the Gravity Boots are doing (null: nothing). */
  grip: Grip = null;
  /** The world's edge, on a level where it collapses (Mission 7). */
  collapse: CollapseState | null = null;
  /** The Prologue, flat and then not (src/game/unfold.ts). */
  unfold: UnfoldState | null = null;
  /** Machines whose bit of street isn't up yet. */
  private folded: Enemy[] = [];
  /** The wire (Mission 8), the cloth you're on of it, and how fast it's rising under you. */
  web: WebState | null = null;
  private onCloth: ClothSpec | null = null;
  /** CLIP's sheets across the stage (its own two, on its island, are its). */
  sheets: Sheet[] = [];
  /** The Clip Dash. */
  readonly clipDash: ClipDashState = createClipDash();
  /** Glitch barriers standing now (the Clip Dash goes through them). */
  private glitchNow: Box[] = [];
  /** CULL's arena (Mission 9): the hall, and then the field of tiles it breaks into. */
  readonly arena: VoidState | null = null;
  private readonly arenaTiles = new Map<Block, VoidTile>();

  constructor(
    readonly level: Level,
    private readonly rng: () => number = Math.random,
    /** Boss weapons already won (from the save). */
    weapons: readonly WeaponId[] = [],
    /** Tools he has (default: everything so far) and notes already found. */
    opts: { tools?: readonly ToolId[]; notes?: readonly string[]; upgrades?: readonly UpgradeId[]; levels?: Readonly<Levels>; bolts?: boolean } = {},
  ) {
    // In the walker you've none of your own kit: it's the walker's guns and feet
    this.tools = new Set(level.walker ? [] : opts.tools ?? ALL_TOOLS);
    this.upgrades = new Set(opts.upgrades ?? []);
    this.levels = { ...NO_LEVELS, ...opts.levels };
    this.hp = this.maxHp;
    this.boltDrops = opts.bolts ?? false;
    this.retune();
    this.range = level.range ? createRange(level.range) : null;
    this.seek = level.home ? createSeek(level.home.hides) : null;
    this.ball = level.home ? createBall(level.home.ball) : null;
    this.notesTaken = new Set(opts.notes ?? []);
    this.cores = (level.cores ?? []).map((k) => ({ pos: { ...k.pos }, base: { ...k.base }, state: 'here' as 'here' | 'broken' | 'lost', hp: CORE.hp, flash: 0 }));
    this.shell = this.tools.has('aegisShell') ? this.maxShell : 0;
    for (const b of level.blocks) if (b.watched) this.watch.set(b, createWatch());
    this.arsenal = createArsenal(weapons);
    this.checkpoint = { area: null, spawn: level.spawn, yaw: level.spawnYaw };
    this.player = createPlayer(level.spawn, level.spawnYaw);
    if (level.walker) {
      this.walker = createWalker();
      this.player.big = { body: WALKER.body, eye: WALKER.eye, chest: WALKER.chest };
    }
    // Each turning room owns copies of its blocks (it turns them in place; the level stays as built)
    for (const spec of level.rooms ?? []) {
      const own = level.blocks.filter((b) => b.room === spec.id).map((b) => ({ ...b, min: { ...b.min }, max: { ...b.max } }));
      this.rooms.push(createRoom(spec, own, level.switches ?? [], level.pads ?? []));
    }
    this.weights.push(...(level.weights ?? []).map(createWeight));
    this.plates.push(...(level.weightPlates ?? []).map(createPlate));
    this.tips.push(...(level.tips ?? []).map((spec) => ({ spec, t: -1, done: false })));
    this.startVantage();
    this.collapse = level.collapse ? createCollapse(level.collapse) : null;
    this.unfold = level.unfold ? createUnfold(level.unfold) : null;
    this.sheets = (level.sheets ?? []).map((q) => createSheet(q));
    this.sweep = level.sweep ? createSweep(level.sweep) : null;
    this.startSprings();
    this.startDeep();
    this.web = level.web ? createWeb(level.web) : null;
    if (level.viewports) this.viewports = createViewports();
    this.watching = level.watch ? createSeen(level.watch) : null;
    this.glow = level.glow ? createGlow(level.glow) : null;
    this.drawnBlocks = level.blocks.filter((b) => b.drawn);
    this.movers = (level.movers ?? []).map((spec) => ({ spec, at: spec.ferry ? 0 : moverAt(spec, 0), boxes: spec.boxes.map((b) => ({ ...b, min: { ...b.min }, max: { ...b.max } })) }));
    if (isVoidLevel(level.blocks)) {
      this.arena = createVoid(level.blocks);
      for (const t of this.arena.tiles) this.arenaTiles.set(t.block, t);
    }
    this.startProportion();
    this.startCosmos();
    this.resetActors();
  }

  /** Rooms not got through yet, back as they were (and NORMAL's, if `all`: a fresh go at the fight). */
  private resetRooms(all: boolean): void {
    const bossRoom = this.boss?.normal?.room.id;
    for (const r of this.rooms) {
      if (this.solved(r) || (!all && r.spec.id === bossRoom)) continue;
      if (this.carry?.room === r) this.carry = null;
      resetRoom(r);
      this.resetWeights((w) => w.spec.room === r.spec.id);
      for (const k of this.plates) if (k.spec.room === r.spec.id) {
        Object.assign(k, createPlate(k.spec));
        this.restoreGroup(k.spec.gate);
      }
      for (const k of this.tips) if (k.spec.room === r.spec.id) {
        k.t = -1;
        k.done = false;
        if (k.spec.shut) this.cullGroup(k.spec.shut, 'hidden');
      }
    }
    // Out in the open: back up in their clamps, and the glass they broke whole again
    this.resetWeights((w) => !w.spec.room && !(w.spec.until && this.fired.has(w.spec.until)));
    if (all) this.carry = null;
    this.updateSolids();
  }
  private resetWeights(which: (w: Weight) => boolean): void {
    for (const w of this.weights) {
      if (!which(w)) continue;
      for (const g of w.broke) this.restoreGroup(g);
      resetWeight(w);
    }
  }

  /** NORMAL's hall as you first find it: its floor whole, no balconies, nothing under it. */
  private resetHall(): void {
    for (const g of new Set(this.level.blocks.map((b) => b.group))) {
      if (g?.startsWith(HALL_FACE)) this.restoreGroup(g);
      else if (g === HALL_HOUSE || g === HALL_NET) this.cullGroup(g, 'hidden');
    }
  }

  /** Everything loose in a room, and NORMAL, goes round with it. */
  private settleTurn(r: RoomState, t: Turn): void {
    applyTurn(r, t);
    const c = r.spec.centre;
    for (const w of this.weights) if (w.spec.room === r.spec.id) turnWeight(w, c, t);
    for (const k of this.plates) if (k.spec.room === r.spec.id) turnPlate(k, c, t);
    const b = this.boss;
    if (b?.normal?.room.id === r.spec.id) turnNormal(b, t);
  }

  /** NORMAL tips a room over with you in it: it goes round you (`time` seconds), and then you fall. */
  tipRoom(r: RoomState, turn: Turn, time: number): boolean {
    const p = this.player;
    if (!this.turnable(r) || !startTurn(r, turn.axis, turn.dir, time, { ...this.chest() })) return false;
    this.carry = { room: r, chest: null, byYou: false, pad: { from: { ...p.pos }, to: { ...p.pos }, tip: true } };
    p.vel = v3();
    this.line = null;
    this.grip = null;
    this.updateSolids();
    this.emit({ type: 'turnStart', room: r.spec.id, byYou: false, pad: false });
    return true;
  }

  /** Are a room's pads lit? (NORMAL puts its hall's out, half beaten.) */
  padsLive(r: RoomState): boolean {
    const b = this.boss;
    return this.turnable(r) && !(b?.normal?.room.id === r.spec.id && (b.normal.act >= 3 || b.mode === 'dormant' || b.mode === 'dying' || b.mode === 'dead'));
  }
  /** Which way to go to bring one of its weights down on NORMAL, as they lie. */
  get lined(): { dir: Vec3; i: number }[] {
    const b = this.boss;
    return b?.normal && !b.normal.turning ? linedUp(b, this.weights.map((w) => (w.spec.room === b.normal!.room.id && w.state === 'rest' ? w : { pos: { x: 1e6, y: 0, z: 1e6 }, half: 1 }))) : [];
  }

  /** What NORMAL's done this step. */
  private normalDoes(b: Boss, n: NonNullable<Boss['normal']>, no: NormalOut, dt: number): void {
    const p = this.player, room = this.rooms.find((r) => r.spec.id === n.room.id);
    for (const e of no.events) this.emit({ type: 'normal', what: e.what, at: e.at, ...(e.dir ? { dir: e.dir } : {}) });
    if (no.tip && room) {
      const turn = padTurn({ x: -no.tip.x || 0, y: -no.tip.y || 0, z: -no.tip.z || 0 });
      if (n.cinematic) this.turnRoom(room, turn, false);
      else this.tipRoom(room, turn, NORMAL.tip);
    }
    if (no.boots) {
      // Act 3: its weights go; the balconies come out of the walls (you're not left in one)
      this.boots = this.tools.has('gravityBoots') ? null : { ...no.boots };
      for (const w of this.weights) if (w.spec.room === n.room.id && w.state !== 'gone') {
        this.emit({ type: 'normal', what: 'gone', at: { ...w.pos } });
        w.state = 'gone';
      }
      this.restoreGroup(HALL_HOUSE);
      this.updateSolids();
      const c = n.room.centre, in1 = n.room.half - LEDGE.depth - 0.6;
      if (p.pos.y < hallFloor(n.room) + LEDGE.top) p.pos = { x: Math.max(c.x - in1, Math.min(c.x + in1, p.pos.x)), y: p.pos.y, z: Math.max(c.z - in1, Math.min(c.z + in1, p.pos.z)) };
    }
    if (no.crash) {
      // Through the floor: whichever face that is by now
      const f = hallFloor(n.room);
      for (const g of new Set(((room?.boxes ?? []) as Block[]).filter((k) => k.max.y < f + 0.1).map((k) => k.group))) if (g) this.cullGroup(g, 'broken', { x: b.pos.x, y: f, z: b.pos.z });
      this.cullGroup(HALL_HOUSE, 'broken', { x: b.pos.x, y: f, z: b.pos.z });
      this.boots = null;
    }
    if (no.ground) {
      this.restoreGroup(HALL_NET);
      const net = this.level.blocks.find((q) => q.group === HALL_NET)!, way = (at: number, lo: number, hi: number) => Math.min(hi - 5, Math.max(lo + 5, at));
      n.landOn = { x: way(p.pos.x - Math.sin(p.yaw) * 9, net.min.x, net.max.x), y: net.max.y, z: way(p.pos.z - Math.cos(p.yaw) * 9, net.min.z, net.max.z) };
    }
    if (no.rock) {
      this.hurtBy = 'rock';
      this.hurt(NORMAL.fall.rock.damage, { x: no.rock.x, y: no.rock.y, z: no.rock.z });
      this.emit({ type: 'normal', what: 'rock', at: { x: no.rock.x, y: no.rock.y, z: no.rock.z } });
    }
    // A band pulling: whatever's in its strip is dragged along it
    for (const k of n.bands) if (k.warn <= 0 && k.pull > 0 && inBand(k, n.room, p.pos)) moveAndCollide(p.pos, bodyOf(p), { x: k.dir.x * NORMAL.bandSpeed * dt, y: 0, z: k.dir.z * NORMAL.bandSpeed * dt }, this.solids);
  }
  /** Falling, with NORMAL under you: held in the air at one height (it's everything else that's going up). */
  get plunging(): boolean {
    const b = this.boss;
    return b?.normal?.act === 4 && this.culled.has(HALL_NET);
  }
  private holdFall(dt: number): void {
    const n = this.boss!.normal!, p = this.player, c = n.room.centre, hold = fallHeight(n.room), up = p.pos.y - hold;
    if (up < 7) {
      const to = Math.max(-26, Math.min(8, -up * 3.2));
      p.vel.y += (to - p.vel.y) * Math.min(1, dt * 9) + TUNING.gravity * dt;
    }
    p.airJumps = p.maxAirJumps;
    const dx = p.pos.x - c.x, dz = p.pos.z - c.z, d = Math.hypot(dx, dz), F = NORMAL.fall.reach;
    if (d > F && p.pos.y < hallFloor(n.room) - 2) p.pos = { x: c.x + (dx / d) * F, y: p.pos.y, z: c.z + (dz / d) * F };
  }

  /** NORMAL's weights: let go by their clamps, falling, coming down on things; and the rooms it's about to tip. */
  private updateWeights(dt: number): void {
    const p = this.player, b = this.boss, n = b?.normal;
    for (const k of this.tips) {
      if (k.done) continue;
      const w = k.spec.when;
      if (k.t < 0) {
        if (p.pos.x < w.min.x || p.pos.x > w.max.x || p.pos.y < w.min.y || p.pos.y > w.max.y || p.pos.z < w.min.z || p.pos.z > w.max.z) continue;
        k.t = 0;
        if (k.spec.shut) this.restoreGroup(k.spec.shut);
        this.emit({ type: 'tipping', room: k.spec.room, now: false });
      }
      k.t += dt;
      const r = this.rooms.find((q) => q.spec.id === k.spec.room);
      if (k.t >= k.spec.delay && r && this.tipRoom(r, k.spec.turn, TIP_TIME)) {
        k.done = true;
        this.emit({ type: 'tipping', room: k.spec.room, now: true });
      }
    }
    if (!this.weights.length) return;
    let moved = false;
    const busy = new Set(this.rooms.filter((r) => r.turning).map((r) => r.spec.id));
    for (const w of [...this.weights].sort((a, z) => a.pos.y - z.pos.y)) {
      if (w.state === 'rest' || w.state === 'gone' || (w.spec.room && busy.has(w.spec.room))) continue;
      const was = w.state, out = stepWeight(w, dt, p.pos, this.solids as readonly Block[], this.level.killY);
      const at = { ...w.pos };
      if (was === 'held' && w.state === 'warn') this.emit({ type: 'weight', what: 'warn', at });
      if (out.let) this.emit({ type: 'weight', what: 'let', at });
      if (w.state !== was) moved = true;
      for (const g of out.smashed) {
        const boxes = (this.solids as readonly Block[]).filter((k) => k.group === g.group).map((k) => ({ min: { ...k.min }, max: { ...k.max } }));
        this.cullGroup(g.group!, 'hidden');
        this.emit({ type: 'weight', what: 'smash', at: { ...at, y: at.y - w.half }, boxes });
      }
      if (w.state !== 'fall' && !out.landed) continue;
      const speed = out.landed || w.speed;
      // On NORMAL
      if (b && n && speed > 6 && !this.cinema && w.spec.room === n.room.id && crushNormal(b, w.box)) {
        w.speed *= 0.4;
        this.emit({ type: 'normal', what: 'crushed', at });
      }
      // On you: it hurts, and shoves you out from under
      const body = bodyBox(p.pos, bodyOf(p));
      if (speed > 4 && !this.carry && boxesOverlap(body, w.box)) {
        if (!w.hit && !this.cinema) {
          w.hit = true;
          this.hurtBy = 'weight';
          this.hurt(WEIGHT.damage, at);
          this.emit({ type: 'weight', what: 'hit', at });
        }
        const c = w.spec.room ? this.rooms.find((r) => r.spec.id === w.spec.room)?.spec.centre : null;
        const ways = [[w.box.max.x - body.min.x, 0], [w.box.min.x - body.max.x, 0], [0, w.box.max.z - body.min.z], [0, w.box.min.z - body.max.z]]
          .filter(([x, z]) => !c || Math.abs(p.pos.x + x - c.x) < this.halfOf(w.spec.room!).x - 0.4 && Math.abs(p.pos.z + z - c.z) < this.halfOf(w.spec.room!).z - 0.4)
          .sort((q, z) => Math.hypot(q[0], q[1]) - Math.hypot(z[0], z[1]));
        const way = ways[0];
        if (way) p.pos = { x: p.pos.x + way[0] * 1.02, y: p.pos.y, z: p.pos.z + way[1] * 1.02 };
      }
      for (const e of this.enemies) if (e.alive && speed > 4 && e.pos.x > w.box.min.x && e.pos.x < w.box.max.x && e.pos.z > w.box.min.z && e.pos.z < w.box.max.z && e.pos.y > w.box.min.y - 0.6 && e.pos.y < w.box.max.y) this.hitEnemy(e, 99, { ...e.pos });
      if (out.landed) {
        moved = true;
        if (out.landed > 3) this.emit({ type: 'weight', what: 'thud', at: { ...at, y: at.y - w.half }, speed: out.landed });
        for (const k of this.plates) {
          if (k.down || k.spec.room !== w.spec.room || !pressing(w, k)) continue;
          k.down = true;
          const left = this.plates.filter((q) => q.spec.gate === k.spec.gate && !q.down).length;
          this.emit({ type: 'weight', what: 'plate', at });
          if (left) continue;
          const gate = (this.solids as readonly Block[]).filter((q) => q.group === k.spec.gate);
          const g = gate[0];
          this.cullGroup(k.spec.gate, 'hidden');
          this.emit({ type: 'weight', what: 'gate', at: g ? { x: (g.min.x + g.max.x) / 2, y: (g.min.y + g.max.y) / 2, z: (g.min.z + g.max.z) / 2 } : at });
        }
      }
    }
    if (moved) this.updateSolids();
  }
  private halfOf(room: string): Vec3 {
    return this.rooms.find((r) => r.spec.id === room)!.size;
  }

  /** Has this room been got through (it stays as it is from then on)? */
  solved(r: RoomState): boolean {
    return !!r.spec.solvedBy && this.fired.has(r.spec.solvedBy);
  }

  /** Every switch, in order (shots find them by their place in this list). */
  private switchList() {
    return this.rooms.flatMap((room) => room.switches.map((sw) => ({ room, sw })));
  }

  /** Can this room be turned now? */
  turnable(r: RoomState): boolean {
    return !r.turning && r.cool <= 0 && !this.solved(r);
  }

  /** How far through its turn a room is (0..1, eased), or 0 if it isn't turning. */
  turnProgress(r: RoomState): number {
    return r.turning ? turnEase(r.turning.t / r.turning.time) : 0;
  }

  /** Turns a room (a switch shot, or NORMAL's doing). Anyone inside goes round with it. */
  turnRoom(r: RoomState, t: Turn, byYou: boolean): boolean {
    if (!this.turnable(r) || !startTurn(r, t.axis, t.dir)) return false;
    const chest = this.chest();
    this.carry = { room: r, chest: inRoomNow(r, chest, 1) ? chest : null, byYou };
    if (this.carry.chest) {
      this.player.vel = v3();
      this.line = null;
    }
    this.updateSolids();
    this.emit({ type: 'turnStart', room: r.spec.id, byYou });
    return true;
  }

  /** Is a pad's turn going on (the room tipping round you)? */
  get padTurning(): boolean {
    return !!this.carry?.pad;
  }

  /** Walking into a gravity pad on a wall: that wall's the floor now (the room tips round you). */
  private checkPads(input: { moveX: number; moveZ: number }): void {
    const p = this.player;
    if (this.carry || this.line || p.stun > 0) return;
    const wish = wishDir(p.yaw, input.moveX, input.moveZ);
    if (Math.hypot(wish.x, wish.z) < 0.3) return;
    const chest = this.chest();
    for (const r of this.rooms) {
      if (!r.pads.length || !inRoomNow(r, chest) || !this.padsLive(r)) continue;
      const body = bodyBox(p.pos, bodyOf(p));
      const pad = r.pads.find((k) => this.pushingInto(k, body, wish));
      if (pad) {
        this.padTurnRoom(r, pad);
        return;
      }
    }
  }

  private pushingInto(k: PadState, body: Box, wish: { x: number; z: number }): boolean {
    const n = k.normal;
    if (Math.abs(n.y) > 0.5) return false; // on the floor or the ceiling: not a wall now
    const l = Math.hypot(wish.x, wish.z);
    if (-(wish.x * n.x + wish.z * n.z) / l < 0.5) return false; // not pushing into its wall
    const r = TURN.padReach;
    const probe: Box = {
      min: { x: body.min.x - (n.x < 0 ? 0 : r) * Math.abs(n.x), y: body.min.y, z: body.min.z - (n.z < 0 ? 0 : r) * Math.abs(n.z) },
      max: { x: body.max.x + (n.x < 0 ? r : 0) * Math.abs(n.x), y: body.max.y, z: body.max.z + (n.z < 0 ? r : 0) * Math.abs(n.z) },
    };
    return boxesOverlap(probe, k.box);
  }

  /** A pad's turn: quick, about where you stand; you come out on the pad's face, facing on across it. */
  private padTurnRoom(r: RoomState, k: PadState): boolean {
    const t = padTurn(k.normal);
    const p = this.player;
    const from = { ...p.pos };
    // Where you'll stand, in the room as it is now: against the pad's face, as far off the floor as you are
    // (and a little more, so the floor that's a wall next isn't in you)
    const c = r.spec.centre, h = Math.abs(k.normal.x) > 0.5 ? r.size.x : r.size.z;
    const to = { ...from, y: from.y + TURN.padClear };
    if (Math.abs(k.normal.x) > 0.5) to.x = c.x - Math.sign(k.normal.x) * h;
    else to.z = c.z - Math.sign(k.normal.z) * h;
    if (!this.turnable(r) || !startTurn(r, t.axis, t.dir, TURN.padTime, padPivot(from, to, t))) return false;
    this.carry = { room: r, chest: null, byYou: true, pad: { from, to } };
    p.vel = v3();
    this.updateSolids();
    this.emit({ type: 'turnStart', room: r.spec.id, byYou: true, pad: true });
    return true;
  }

  /** Rooms turning: carry whoever's inside round, and at the end, put the turn in place. */
  private updateRooms(dt: number): void {
    for (const r of this.rooms) {
      r.cool = Math.max(0, r.cool - dt);
      const t = r.turning;
      if (!t) continue;
      t.t += dt;
      const c = this.carry?.room === r ? this.carry : null;
      if (c?.pad) {
        // Held where you stood while the room tips round you; then set down on what's the floor now
        this.player.pos = { ...c.pad.from };
        this.player.vel = v3();
        if (t.t < t.time) continue;
        r.turning = null;
        r.cool = TURN.padCool;
        this.settleTurn(r, t);
        this.updateSolids();
        if (c.pad.tip) {
          // (Your middle's where it was, in the room; you're the right way up, and falling)
          const up = this.chest().y - this.player.pos.y, m = r.spec.centre, h = r.size;
          const q = quarterPoint({ ...c.pad.to, y: c.pad.to.y + up }, m, t.axis, t.dir), in1 = (v: number, a: number, w: number) => Math.max(a - w + 0.45, Math.min(a + w - 0.45, v));
          this.player.pos = { x: in1(q.x, m.x, h.x), y: Math.max(m.y - h.y + 0.02, Math.min(m.y + h.y - 1.9, q.y - up)), z: in1(q.z, m.z, h.z) };
          this.player.grounded = false;
          this.unstick(r);
        } else {
          this.player.pos = quarterPoint(c.pad.to, r.spec.centre, t.axis, t.dir);
          this.player.grounded = false;
          this.lift();
        }
        this.carry = null;
        this.emit({ type: 'turnEnd', room: r.spec.id, pad: !c.pad.tip });
        continue;
      }
      const k = turnEase(t.t / TURN.time);
      const angle = (t.dir * Math.PI * k) / 2;
      const chestUp = this.chest().y - this.player.pos.y;
      if (c?.chest) {
        const q = rotatePoint(c.chest, r.spec.centre, t.axis, angle);
        this.player.pos = { x: q.x, y: q.y - chestUp, z: q.z };
      }
      if (t.t < TURN.time) continue;
      // Done: the boxes where the turn leaves them
      r.turning = null;
      r.cool = TURN.cool;
      this.settleTurn(r, t);
      this.updateSolids();
      if (c?.chest) {
        const q = quarterPoint(c.chest, r.spec.centre, t.axis, t.dir);
        this.player.pos = { x: q.x, y: q.y - chestUp, z: q.z };
        this.player.vel = v3();
        this.player.grounded = false;
        this.unstick(r);
      }
      if (c) this.carry = null;
      this.emit({ type: 'turnEnd', room: r.spec.id });
    }
  }

  /** Set down by a pad's turn: if anything's in you (it shouldn't be), up out of it. */
  private lift(): void {
    const p = this.player;
    for (let i = 0; i < 40; i++) {
      if (!this.solids.some((s) => boxesOverlap(bodyBox(p.pos, bodyOf(p)), s))) return;
      p.pos = { ...p.pos, y: p.pos.y + 0.05 };
    }
  }

  /** After a turn: if a wall's turned into you, out you come, toward the room's middle. */
  private unstick(r: RoomState): void {
    const p = this.player;
    const c = r.spec.centre;
    for (let i = 0; i < 60; i++) {
      const box = bodyBox(p.pos, bodyOf(p));
      if (!this.solids.some((s) => boxesOverlap(box, s))) return;
      const mid = { x: c.x, y: c.y - 0.85, z: c.z };
      const dx = mid.x - p.pos.x, dy = mid.y - p.pos.y, dz = mid.z - p.pos.z;
      const d = Math.hypot(dx, dy, dz) || 1;
      p.pos = { x: p.pos.x + (dx / d) * 0.1, y: p.pos.y + (dy / d) * 0.1, z: p.pos.z + (dz / d) * 0.1 };
    }
  }

  /** A shot found a switch: its room turns. */
  private hitSwitch(i: number, at: Vec3): void {
    const s = this.switchList()[i];
    if (!s || !this.turnable(s.room)) return;
    this.emit({ type: 'switchHit', at });
    this.turnRoom(s.room, { axis: s.sw.spec.axis, dir: s.sw.spec.dir }, true);
  }

  /** What a player hit at this index in hittables() is. */
  private hitTarget(index: number, damage: number, weapon: WeaponId, at: Vec3, dir?: Vec3, crit = false): 'killed' | 'other' {
    const n = this.enemies.length;
    if (index < n) return this.hitEnemy(this.enemies[index], damage, at, dir, crit) === 'killed' ? 'killed' : 'other';
    if (index === n) {
      if (this.boss) this.hitBoss(damage, weapon, at, dir);
      return 'other';
    }
    const sw = index - n - 1;
    const switches = this.switchList().length;
    const targets = this.range?.targets.length ?? 0;
    if (sw < switches) this.hitSwitch(sw, at);
    else if (sw < switches + targets) this.hitRangeTarget(sw - switches, false, at);
    else {
      const extras = this.bossExtras();
      const i = sw - switches - targets;
      if (i < extras.length) return extras[i].hit(damage * this.power) ? 'killed' : 'other';
      const core = this.cores[i - extras.length];
      if (core) return this.hitCore(core, damage, at) ? 'killed' : 'other';
      const ship = this.dropships[i - extras.length - this.cores.length];
      if (ship) {
        this.emit({ type: 'enemyHit', at, dmg: damage, key: ship });
        this.chargeUltra(damage * OVERDRIVE.perDamage);
        if (!hitDropship(ship, damage)) return 'other';
        this.emit({ type: 'dropshipDown', at: { ...ship.pos } });
        if (this.boltDrops) this.emit({ type: 'boltsGot', n: 6, at: { ...ship.pos } });
        return 'killed';
      }
      if (this.ball && i === extras.length + this.cores.length + this.dropships.length) this.punt(dir ?? { x: at.x - this.player.pos.x, y: 0, z: at.z - this.player.pos.z }, BALL.shot);
    }
    return 'other';
  }

  /** The board: the count starts (then the range's targets come up and the clock starts: 'rangeGo'). */
  startRange(): void {
    if (!this.range) return;
    startRange(this.range);
    this.emit({ type: 'rangeStart', n: this.range.targets.length });
  }

  /** The bell: your eyes shut, a count, and Pip's somewhere. */
  startSeek(): void {
    if (!this.seek) return;
    startSeek(this.seek, this.player.pos, this.rng);
    this.emit({ type: 'seek', cue: 'start', at: { ...this.player.pos }, found: 0, time: 0 });
  }
  private updateHome(dt: number): void {
    const p = this.player, s = this.seek, was = s ? { ...s.spots[s.at] } : null;
    if (s && was) {
      const eye = this.eye(), cue = stepSeek(s, dt, eye, lookDir(p.yaw, p.pitch), (to) => lineOfSight(eye, to, this.solids), this.rng);
      if (cue) this.emit({ type: 'seek', cue, at: was, found: s.found, time: s.t });
    }
    if (!this.ball) return;
    const water = (x: number, z: number) => this.level.water.find((w) => x > w.min.x && x < w.max.x && z > w.min.z && z < w.max.z)?.max.y ?? null;
    for (const c of stepBall(this.ball, dt, { solids: this.solids, water, player: { pos: p.pos, h: bodyOf(p).hi.y, vel: p.vel, yaw: p.yaw }, bounds: this.level.home!.bounds })) this.emit({ type: 'ball', cue: c.what, n: c.n, at: c.at });
  }
  private punt(dir: Vec3, speed: number): void {
    if (!this.ball) return;
    const c = hitBall(this.ball, dir, speed);
    this.emit({ type: 'ball', cue: c.what, n: c.n, at: c.at });
  }

  private hitRangeTarget(i: number, blade: boolean, at: Vec3): void {
    const r = this.range;
    if (!r) return;
    const t = r.targets[i];
    const res = hitRange(r, i, blade);
    if (res === 'glanced') this.emit({ type: 'guarded', at });
    if (res === 'broke' || res === 'cleared') this.emit({ type: 'rangeHit', at: { ...t.pos }, left: targetsLeft(r) });
    if (res === 'cleared') this.emit({ type: 'rangeDone', time: r.t });
  }

  /** A seeker mine went off: it hurts you if you're close. */
  private blowMine(e: Enemy): void {
    if (!e.boom) return;
    e.boom = false;
    this.emit({ type: 'mineBoom', at: { ...e.pos } });
    const c = this.chest();
    if (Math.hypot(c.x - e.pos.x, c.y - e.pos.y, c.z - e.pos.z) < MINE.blast) this.hurt(MINE.damage, e.pos);
  }

  /** Level blocks plus whatever part of each door is shut right now. */
  get solids(): readonly Box[] {
    return this.solidsNow;
  }

  private updateSolids(): void {
    const keep = (b: Block) => {
      if (b.crash) return false; // (a barrier on a rail: you crash through it, it doesn't stop you: crashes())
      if (b.group && this.culled.has(b.group)) return false;
      if (b.group && this.unfold && !unfolded(this.unfold, b.group)) return false;
      if (b.watched && !this.watch.get(b)!.solid) return false;
      if (b.drawn && !this.drawnNow.has(b)) return false;
      if (this.cosmos && b.group && this.cosmosRoad.has(b.group) && !this.cosmos.road.has(b.group)) return false;
      if (b.group && this.champ?.gone.has(b.group)) return false;
      const t = this.arenaTiles.get(b);
      return !t || tileSolid(t);
    };
    const sheets = this.sheetsNow(), body = sheets.size ? bodyBox(this.player.pos, bodyOf(this.player)) : null;
    this.solidsNow = this.level.blocks.filter((b) => !b.room && keep(b));
    // A turning room's walls aren't there while it turns (you go round with it)
    for (const r of this.rooms) if (!r.turning) for (const b of r.boxes as Block[]) if (keep(b)) this.solidsNow.push(b);
    for (const d of this.doors) {
      const b = doorSolid(d);
      if (b) this.solidsNow.push(b);
    }
    // NORMAL's weights, at rest (or held up)
    for (const w of this.weights) if (weightSolid(w) && !this.rooms.some((r) => r.turning && r.spec.id === w.spec.room)) this.solidsNow.push(w.box);
    // Toys and mannequins (moved in place: updateIllusion)
    for (const t of this.toys) if (!t.held) this.solidsNow.push(t.box);
    for (const m of this.models) this.solidsNow.push(m.box);
    // What moves (its boxes are moved in place: stepMovers)
    for (const m of this.movers) this.solidsNow.push(...m.boxes);
    // What's been stretched (moved in place: updateProportion)
    for (const s of this.stretches) this.solidsNow.push(s.box);
    // CULL's pictures of itself
    for (const q of this.boss?.cull?.pictures ?? []) if (!q.gone && !q.real) this.solidsNow.push(q.box);
    // A miniboss's field, while it's up
    if (this.mini?.state === 'on') this.solidsNow.push(...this.mini.posts);
    // Its wall, till it's beaten
    if (this.mini?.wall && this.mini.state !== 'done') this.solidsNow.push(this.mini.wall.slab);
    // A champion: the way on barred till it's down
    if (this.champ) this.solidsNow.push(...champSolids(this.champ));
    // CLIP's sheets: what they cut, as it is now (nothing's ever drawn where you're standing: it waits till you're out)
    if (body) {
      this.solidsNow = this.solidsNow.map((b) => ((b as Block).sheets ? cutBlock(sheets, b as Block) : b)).filter((b): b is Box => !!b && !((b as Block).sheets && boxesOverlap(body, b)));
      const cage = this.boss?.clip ? cageBox(this.boss) : null;
      if (cage) this.solidsNow.push(cage);
    }
    // The wire's walls, till their threads are pulled
    if (this.web) this.solidsNow.push(...webWalls(this.web));
    // The world's edge: nothing south of it
    const c = this.collapse;
    if (c?.on) this.solidsNow = this.solidsNow.map((b) => clipBox(c, b)).filter((b): b is Box => !!b);
    this.glitchNow = this.solidsNow.filter((b) => (b as Block).glitch);
  }

  /** A boss's cinematic is playing: CULL's (the first time you walk into its hall), VERTEX's (the first
   *  time into its tower), FACE's (the first time into its dome), FOG's (the first time into its grove). */
  get cinema(): boolean {
    const b = this.boss;
    return !!b && ((b.mode === 'transform' && !!b.cull) || (b.mode === 'intro' && (!!b.cull?.cinematic || !!b.vertex?.cinematic || !!b.face?.cinematic || !!b.fog?.cinematic || !!b.mesh?.cinematic || !!b.clip?.cinematic || !!b.normal?.cinematic || !!b.ray?.cinematic || !!b.edge?.cinematic || !!b.depth?.cinematic || !!b.scale?.cinematic || !!b.penrose?.cinematic || !!b.spline?.cinematic)));
  }
  /** A boss coming apart, filmed (src/game/finale.ts): you stand and watch, and nothing can hurt you. */
  get finale(): boolean {
    const b = this.boss;
    return !!b && b.mode === 'dying' && b.kind in FINALE;
  }
  /** Rivet's walker, if you're in it (null otherwise). */
  walker: WalkerState | null = null;
  /** How far you've got in CULL's fight (you come back to that); in through its lens. */
  cullAct: 1 | 2 | 3 = 1;
  cullIn = false;
  /** Its shoulder rockets in the air. */
  rockets: Rocket[] = [];
  /** SCALE's cinematic has played. */
  private scaleSeen = false;
  /** VANTAGE's cinematic has played. */
  private vantageSeen = false;
  /** SPLINE's cinematic has played. */
  private splineSeen = false;
  /** On a rail (grinding), or null. */
  grind: GrindState | null = null;
  /** The rail you last came off, and how long till it'll catch you again. */
  private lastRail: Rail | null = null;
  private railWait = 0;
  /** A lane hop in the air (planHop): the rail it's taking you to, how long it's been, how long it takes. */
  hop: { rail: Rail; t: number; time: number } | null = null;
  /** The hook the Ray Line's locked onto (sticky: src/game/line.ts hookLock), and a press waiting for a lock. */
  private hookHeld: Vec3 | null = null;
  private lineBuffer = 0;
  /** A grind run's rules (Level.grindRun): on the way, not once its boss is up (its fight has its own). */
  private get runRules(): Level['grindRun'] {
    const b = this.boss;
    if (b?.spline && b.mode !== 'dormant') return SPLINE.run; // (SPLINE's fight's a run of its own, on its circuit)
    return b && b.mode !== 'dormant' ? undefined : this.level.grindRun;
  }
  /** A grind run's barriers (Block.crash): not solid, but you crash going through them. */
  private get crashBlocks(): readonly Block[] {
    return (this.crashList ??= this.level.blocks.filter((b) => b.crash));
  }
  private crashList: Block[] | undefined;
  /** Each vantage bridge: how far its pieces are into place (0..1), or -1 while they're still scattered. */
  vantageT: number[] = [];
  /** Seconds till VANTAGE's magma can burn you again. */
  private magmaWait = 0;
  /** Each watched (or shy) stone: there now; and how long its gaze has been wrong (it goes after a moment). */
  gazeOn: boolean[][] = [];
  private gazeWrong: number[][] = [];
  /** The vantage pad you're standing on (-1: none). */
  private onVantage = -1;
  /** Loop halls you've walked out of (backwards), and how many times you've gone round. */
  readonly loopsPassed = new Set<number>();
  loopCount = 0;
  /** VERTEX's cinematic has played (a retry goes straight to the fight). */
  private vertexSeen = false;
  /** FACE's cinematic has played. */
  private faceSeen = false;
  /** FOG's cinematic has played. */
  private fogSeen = false;
  /** MESH's cinematic has played. */
  private meshSeen = false;
  /** DEPTH's cinematic has played. */
  private depthSeen = false;
  /** CLIP's cinematic has played. */
  private clipSeen = false;
  /** NORMAL's cinematic has played. */
  private normalSeen = false;
  /** RAY's cinematic has played. */
  private raySeen = false;
  /** RAY's tower: what's lit, and how seen you are (null elsewhere). */
  watching: SeenState | null = null;
  /** FOG's marsh: its lanterns, and how far the dark has you (null elsewhere). */
  glow: GlowState | null = null;
  /** What's drawn just now (Block.drawn). */
  readonly drawnNow = new Set<Block>();
  private drawnBlocks: Block[] = [];
  /** Things on tracks: where each is along its own (0..1), and its boxes now. (A ferry: how long it's been waiting to go.) */
  movers: { spec: MoverSpec; at: number; boxes: Box[]; held?: number }[] = [];
  /** EDGE's cinematic has played. */
  private edgeSeen = false;
  /** How many times EDGE has been shorted. */
  private shorts = 0;

  /** CULL's arena, each step: the hall breaking (the cinematic), then the floor changing under you. */
  private stepArena(dt: number): void {
    const v = this.arena;
    const b = this.boss;
    if (!v || !b) return;
    const p = this.player;
    const standing = p.grounded || p.vel.y <= 0 ? tileUnder(v, p.pos) : null;
    const was = standing ? { ...standing.at } : null;
    const out: VoidOut = emptyVoidOut();
    if (b.cull && b.mode === 'intro' && b.cull.cinematic) stepBreak(v, b.t + dt, dt, out);
    else if (v.broken && b.mode !== 'dormant' && b.mode !== 'intro' && b.mode !== 'dying' && b.mode !== 'dead') {
      if (b.cull?.full?.stage === 'inside') return; // (you're not there)
      const phase: VoidPhase = b.cull?.risen ? 'ring' : b.cull?.act === 2 ? 'shuffle' : 'drift'; // (its final form: the ring)
      const look = lookDir(p.yaw, p.pitch);
      const l = Math.hypot(look.x, look.z) || 1;
      stepVoid(v, dt, phase, { feet: p.pos, look: { x: look.x / l, z: look.z / l }, rng: this.rng, standing, keep: b.cull?.refuge ?? null }, out);
    } else return;
    // Whatever you're standing on carries you
    if (standing && was && tileSolid(standing)) {
      p.pos = { x: p.pos.x + standing.at.x - was.x, y: p.pos.y + standing.at.y - was.y, z: p.pos.z + standing.at.z - was.z };
    }
    for (const g of out.walls) this.cullGroup(g);
    for (const at of out.warned) this.emit({ type: 'tileWarn', at });
    for (const at of out.gone) this.emit({ type: 'tileGone', at });
    for (const at of out.back) this.emit({ type: 'tileBack', at });
    for (const at of out.dropped) this.emit({ type: 'tileDropped', at });
    if (out.shifted) this.emit({ type: 'tileShift', at: out.shifted });
    if (out.cracked) this.emit({ type: 'floorCracked', at: { ...p.pos } });
    if (out.ringed) this.emit({ type: 'ringFormed', at: { ...p.pos } });
    for (const at of out.zapMarked) this.emit({ type: 'tileZapMarked', at });
    for (const at of out.zapped) this.emit({ type: 'tileZapped', at });
    // A zap's burn: it has you if you're on it
    for (const t of v.tiles) {
      if (t.zap >= 0 && zapHits(t, p.pos)) {
        t.zapHit = true;
        this.emit({ type: 'tileZapHit', at: { ...p.pos } });
        this.hurt(VOID.zap.damage, null);
      }
    }
    if (out.changed && !out.walls.length) this.updateSolids();
  }

  get enemiesLeft(): number {
    return this.enemies.filter((e) => e.alive || e.waiting).length;
  }

  /** The highest you've been since you last stood on something (Level.fallFar). */
  private fallTop = -Infinity;

  /** Something saw you near `at`: the machines asleep near it wake up. */
  raiseAlarm(at: Vec3): void {
    const woke: Vec3[] = [];
    for (const e of this.enemies) {
      if (!e.waiting || Math.hypot(e.spawn.x - at.x, e.spawn.z - at.z) > WATCH.alarm || Math.abs(e.spawn.y - at.y) > WATCH.floor) continue;
      e.waiting = false;
      e.alive = true;
      e.aware = true;
      woke.push({ ...e.pos });
    }
    this.emit({ type: 'alarm', at: { ...at }, woke });
  }

  eye(): Vec3 {
    const p = this.player.pos;
    return { x: p.x, y: p.y + eyeHeight(this.player), z: p.z };
  }

  /** Point enemies aim at (low while you slide). */
  chest(): Vec3 {
    const p = this.player.pos;
    if (this.player.big) return { x: p.x, y: p.y + this.player.big.chest, z: p.z };
    return { x: p.x, y: p.y + (this.player.slide > 0 ? 0.5 : 1.1), z: p.z };
  }

  drain(): SimEvent[] {
    const e = this.events;
    this.events = [];
    return e;
  }

  private emit(e: SimEvent): void {
    this.events.push(e);
  }

  private resetActors(): void {
    this.enemies = this.level.enemies.map((s, i) => createEnemy(s, i * 1.7));
    this.foldEnemies();
    // A miniboss you went down in: all as it was (its field down, its machines gone)
    const mini = this.mini;
    if (mini?.state === 'on') {
      mini.state = 'waiting';
      mini.wave = -1;
    }
    if (mini && mini.state !== 'done' && mini.wall) mini.wall = this.freshWall(mini.spec);
    if (mini) this.updateSolids();
    if (this.champ && this.champ.state !== 'done') {
      resetChamp(this.champ);
      this.updateSolids();
    }
    // CULL's ships go, and come again (the town's machines are all back, so are its waves)
    this.dropships = [];
    this.quietProportion();
    this.shipsSent.clear();
    this.carried = null;
    this.thrown = [];
    this.falling = [];
    this.fuelling = [];
    this.pieces = [];
    this.pickups = this.level.pickups.map((p) => placedPickup(p.pos, p.big));
    this.doors = this.level.doors.map(createDoor);
    // The Viewport Gun's cubes, back where they started; gates shut but the ones latched open
    this.cubes = (this.level.cubes ?? []).map(createCube);
    if (this.viewports) this.viewports.ports = [null, null];
    this.plateDown = (this.level.plates ?? []).map((_, i) => this.latched.has(i));
    for (const gate of this.gates) {
      if (this.gateOpen(gate)) {
        if (!this.culled.has(gate)) this.cullGroup(gate, 'hidden');
      } else if (this.culled.has(gate)) this.restoreGroup(gate);
    }
    // RAY's tower: its watchers back on their rounds
    if (this.watching) this.watching = createSeen(this.watching.spec, this.watching);
    // A fresh go at RAY gets its room's cover back
    for (const g of [...this.culled]) {
      if (!g.startsWith(COVER)) continue;
      this.culled.delete(g);
      this.emit({ type: 'restored', group: g });
    }
    // ...and CLIP's last run isn't there till it runs (nor the edge past where it stopped)
    for (const g of new Set(this.level.blocks.map((b) => b.group).filter((g): g is string => !!g?.startsWith(LAST)))) if (!this.culled.has(g)) this.cullGroup(g, 'hidden');
    if (this.collapse && this.level.collapse && this.level.boss?.kind === 'clip') this.collapse.spec = this.level.collapse;
    // ...Mission 2's vending machines (but not where the cut's been), and EDGE's square
    for (const g of [...this.culled]) {
      const cutAway = this.sweep && this.sweep.spec.sections.findIndex((k) => k.groups.includes(g)) >= 0 && this.sweep.spec.sections.findIndex((k) => k.groups.includes(g)) < this.sweep.i;
      if (!(g.startsWith('vend') && !cutAway) && !g.startsWith('sq')) continue;
      this.culled.delete(g);
      this.barricades.delete(g);
      this.emit({ type: 'restored', group: g });
    }
    // CLIP's walls aren't there until it puts them there
    for (const g of new Set(this.level.blocks.map((b) => b.group).filter((g): g is string => !!g && g.startsWith(CLIP_WALL)))) {
      if (!this.fired.has(g)) this.cullGroup(g, 'hidden');
    }
    // Barricades still standing are whole again
    for (const b of this.level.blocks) if (b.breakable && b.group && !this.culled.has(b.group)) this.barricades.set(b.group, b.breakable);
    // Nothing comes back on ground that's been deleted
    const gone = this.level.blocks.filter((b) => b.group && this.culled.has(b.group));
    const over = (q: Vec3) => gone.some((b) => q.x > b.min.x && q.x < b.max.x && q.z > b.min.z && q.z < b.max.z);
    for (const e of this.enemies) if (over(e.pos)) e.alive = false;
    this.pickups = this.pickups.filter((k) => !over(k.pos));
    // Rooms not got through yet are as they were; NORMAL's door is open again
    this.resetHall();
    this.resetRooms(true);
    // CULL's arena: once it's broken it stays broken (you don't sit through it twice); the fight starts over
    if (this.arena?.broken) breakAtOnce(this.arena);
    if (!this.culled.has(SEAL) && this.level.blocks.some((b) => b.group === SEAL)) this.cullGroup(SEAL, 'hidden');
    this.boss = this.level.boss ? createBoss(this.level.boss, this.coresStanding + this.coresLost) : null;
    // CULL's hollows go with it; beaten once, it's straight back to its final form
    this.enemies = this.enemies.filter((e) => e.kind !== 'hollow');
    if (this.boss?.cull) Object.assign(this.boss.cull, { resume: this.cullAct, inLens: this.cullIn });
    this.boots = null;
    this.updateSolids();
    this.line = null;
    this.collectorTimer = COLLECTORS.first;
    this.ring = null;
    this.bubbles = [];
    this.heat = 0;
    this.overheated = false;
    this.overdrive = 0;
    this.lock = null;
    this.blastWait = 0;
    this.shots = [];
    this.enemyShots = [];
    this.cleared = false;
  }

  /** Seconds before the Ray Line can fire again. */
  get lineWait(): number {
    return this.lineCooldown;
  }

  get coresBroken(): number {
    return this.cores.filter((c) => c.state === 'broken').length;
  }

  get coresLost(): number {
    return this.cores.filter((c) => c.state === 'lost').length;
  }

  /** Mission 3: the power pylons still up (each one feeds FACE two more panels). */
  get coresStanding(): number {
    return this.cores.filter((c) => c.state === 'here').length;
  }

  /**
   * What player shots and the ring can hit: enemies, then the boss (last). `aiming`: for aim assist, which
   * leaves out FOG hidden in its mist (finding it is the point).
   */
  private hittables(): Hittable[] {
    // A burrower under the floor isn't there to hit (its place in the list is kept)
    const list: Hittable[] = this.enemies.map((e) => (e.under ? { pos: e.pos, radius: 0, alive: false } : e));
    const b = this.boss;
    // The boss's place is kept even without one: the switches come after it
    if (b) list.push({ pos: bossCentre(b), radius: bossRadius(b), alive: tangible(b) });
    else list.push({ pos: v3(0, -1e4, 0), radius: 0, alive: false });
    for (const { room, sw } of this.switchList()) list.push({ pos: sw.pos, radius: TURN.switchRadius, alive: this.turnable(room) });
    // The range's targets come last
    for (const t of this.range?.targets ?? []) list.push({ pos: t.pos, radius: RANGE.radius, alive: t.up });
    // The boss's extras after them (FACE's pods, FOG's lanterns)
    for (const x of this.bossExtras()) list.push({ pos: x.pos, radius: x.radius, alive: x.alive });
    // Mission 3's shield cores last
    for (const c of this.cores) list.push({ pos: c.pos, radius: CORE.radius, alive: c.state === 'here' });
    // CULL's drop-ships after everything
    for (const d of this.dropships) list.push({ pos: d.pos, radius: DROPSHIP.radius, alive: shipUp(d) });
    if (this.ball) list.push({ pos: this.ball.pos, radius: BALL.radius, alive: true });
    return list;
  }

  equip(id: WeaponId): void {
    const a = this.arsenal;
    if (!a.owned.includes(id) || a.equipped === id) return;
    a.equipped = id;
    if (this.ring) this.emit({ type: 'ringGone', at: { ...this.ring.pos } });
    this.ring = null;
    this.emit({ type: 'weaponSwitched', id });
  }

  cycleWeapon(step: number): void {
    this.equip(cycled(this.arsenal, step));
  }

  /** Damage from the player's weapons to an enemy. */
  private hitEnemy(e: Enemy, damage: number, at: Vec3, dir?: Vec3, crit = false, blow?: Blow): 'hit' | 'killed' | 'ignored' {
    // A heavy's armoured: only its head and back (a CRIT) take it all; after a slam it's open, all of it a CRIT
    if (e.kind === 'heavy') {
      if (e.state === 'open') crit = true;
      if (!crit) damage *= HEAVY.armour;
    }
    // A wall's eye, shut: it glances off
    if (e.kind === 'eye' && !eyeOpen(e)) {
      this.emit({ type: 'guarded', at, shield: true });
      return 'ignored';
    }
    if (crit) damage *= CRIT.mult;
    // Which way the hit came (a warden's shield takes it from in front): the shot's way, else from you
    const c = this.chest();
    const way = dir ?? { x: e.pos.x - c.x, y: 0, z: e.pos.z - c.z };
    const real = damage * this.power, r = damageEnemy(e, real, way);
    if (r === 'guarded') {
      this.emit({ type: 'guarded', at, shield: true });
      return 'ignored';
    }
    if (r === 'ignored') return r;
    this.chargeUltra(damage * OVERDRIVE.perDamage);
    this.emit({ type: 'enemyHit', at, dmg: real, crit, key: e });
    if (r !== 'killed') {
      // It reels, is knocked back, launched, spiked (src/game/react.ts)
      const was = airborne(e);
      const how = takeBlow(e, blow ?? (damage >= BLAST.damage ? 'blast' : 'bolt'), way, damage);
      if (how.launched) this.emit({ type: 'launched', at: { ...e.pos } });
      else if (how.staggered && !was && !airborne(e)) this.emit({ type: 'staggered', at: { ...e.pos }, key: e });
      if (was && blow !== 'spike' && airborne(e)) this.emit({ type: 'juggled', at: { ...e.pos } });
      return r;
    }
    this.emit({ type: 'enemyKilled', at: { ...e.pos }, kind: e.kind, crit, big: damage >= BLAST.damage });
    this.blowMine(e);
    this.pieces.push(...splitPieces(e));
    const drop = rollDrop(e.pos, this.rng, this.arsenal.owned.length > 1);
    if (drop) this.pickups.push(drop);
    if (this.boltDrops) {
      // Straight into your pocket (no drop to chase, or to lose off the edge)
      const n = rollBolts(this.rng);
      if (n) this.emit({ type: 'boltsGot', n, at: { x: e.pos.x, y: e.pos.y + 0.6, z: e.pos.z } });
    }
    return r;
  }

  /**
   * Things of the boss's you can shoot that aren't the boss: FACE's pods (one shot pops one), FOG's
   * lanterns (a shot lights one). Always the same list, in the same order, for a step (hittables() indexes it).
   */
  private bossExtras(): { pos: Vec3; radius: number; alive: boolean; key: unknown; hit: (dmg: number) => boolean }[] {
    const b = this.boss;
    const out: { pos: Vec3; radius: number; alive: boolean; key: unknown; hit: (dmg: number) => boolean }[] = [];
    // The wire's points
    if (this.web) for (const q of webPoints(this.web)) out.push({ pos: q.pos, radius: q.radius, alive: q.alive, key: q.key, hit: () => {
      const what = q.hit();
      if (what) this.emit({ type: 'web', what, at: { ...q.pos } });
      return !!what;
    } });
    // A champion's parts: the soft one, open or not; its armour
    const ch = this.champ;
    if (ch) for (const q of ch.parts) out.push({ pos: q.pos, radius: q.radius, alive: ch.state === 'on' && q.alive, key: q, hit: (dmg) => {
      const at = { ...q.pos }, r = hitPart(ch, q, dmg);
      if (r === 'glanced') { this.emit({ type: 'guarded', at }); return false; }
      this.emit({ type: 'enemyHit', at, dmg, key: q });
      if (r !== 'down') return false;
      this.enemyShots = [];
      this.updateSolids();
      this.emit({ type: 'champ', what: 'dead', kind: ch.spec.kind, at: { ...ch.pos } });
      return true;
    } });
    // The town's own handles, the express's engine, and the one that grows you back
    for (const s of this.stretches) out.push({ pos: stretchHandle(s), radius: STRETCH.radius, alive: stretchLive(s), key: s, hit: (dmg) => {
      const at = stretchHandle(s), what = hitStretch(s, dmg);
      this.emit({ type: 'stretch', what: what ?? 'hit', kind: s.spec.kind, axis: s.spec.axis, at });
      return !!what;
    } });
    if (this.express) {
      const x = this.express;
      out.push({ pos: expressEngine(x), radius: 2.5, alive: expressLive(x), key: x, hit: (dmg) => {
        const at = expressEngine(x);
        if (!hitExpress(x, dmg)) { this.emit({ type: 'enemyHit', at, dmg, key: x }); return false; }
        for (const e of this.enemies) if (e.alive && Math.hypot(e.pos.x - at.x, e.pos.z - at.z) < EXPRESS.blast) this.hitEnemy(e, EXPRESS.blastDamage, { ...e.pos });
        this.chipAround(at, EXPRESS.blast * 0.7, 30);
        this.emit({ type: 'express', what: 'wreck', at });
        return true;
      } });
    }
    const grow = this.level.proportion?.shrink;
    if (grow) out.push({ pos: grow.handle, radius: SHRINK.radius, alive: this.small && !this.resizing, key: 'grow', hit: (dmg) => {
      this.growLeft -= dmg;
      this.emit({ type: 'growHandle', at: grow.handle });
      if (this.growLeft > 0) return false;
      this.growBack();
      return true;
    } });
    // SCALE's handles, while it's big: break one and it shrinks
    const sc = b?.scale;
    if (sc && b) {
      for (const a of AXES) {
        out.push({ pos: handlePos(b, a), radius: handleRadius(b), alive: scaleHandleUp(b, a) && !this.cinema, key: `handle-${a}`, hit: (dmg) => {
          const at = handlePos(b, a);
          if (hitHandle(b, a, dmg)) {
            this.emit({ type: 'handleBroke', at, axis: a, left: handlesLeft(b) });
            if (sc.act === 1) this.emit({ type: 'scaleShrink', at: bossCentre(b), left: handlesLeft(b) });
            return true;
          }
          this.emit({ type: 'handleHit', at, axis: a });
          return false;
        } });
      }
    }
    // SPLINE's handles, and the knots it ties
    if (b?.spline) {
      const sp = b.spline;
      for (const i of [0, 1] as const) {
        const at = handleAt(sp, i);
        out.push({ pos: at, radius: SPLINE.handle.radius, alive: handleUp(b, i), key: `spline-handle-${i}`, hit: (dmg) => {
          const off = hitSplineHandle(b, i, dmg);
          this.chargeUltra(dmg * OVERDRIVE.perDamage);
          this.emit({ type: 'splineShot', what: 'handle', at, off });
          return off;
        } });
      }
      for (const k of sp.hazards) if (k.kind === 'knot') {
        const at = knotAt(sp, k);
        out.push({ pos: at, radius: SPLINE.knot.half, alive: k.hp > 0 && k.t > SPLINE.grow, key: k, hit: (dmg) => {
          const off = hitKnot(sp, k, dmg);
          this.emit({ type: 'splineShot', what: 'knot', at, off });
          return off;
        } });
      }
    }
    // CLIP's sheets, by their handles: the stage's, and in the fight, its own
    for (const q of this.sheets) if (q.spec.push) out.push({ pos: q.handle, radius: SHEET.handle, alive: q.on && Math.hypot(q.handle.x - this.player.pos.x, q.handle.z - this.player.pos.z) < 40, key: q, hit: (damage) => {
      shoveSheet(q, damage);
      this.emit({ type: 'sheet', what: 'shove', at: { ...q.handle } });
      return false;
    } });
    if (b?.clip) for (const i of [0, 1] as const) {
      const q = b.clip.sheets[i];
      out.push({ pos: q.handle, radius: SHEET.handle, alive: handleLive(b, i), key: q, hit: (damage) => {
        if (!shoveClip(b, i, damage)) return false;
        this.chargeUltra(damage * OVERDRIVE.perDamage * 0.5);
        this.emit({ type: 'sheet', what: 'shove', at: { ...q.handle } });
        return false;
      } });
    }
    // The plumb's locks, up on NORMAL's balconies
    if (b?.normal) for (const l of b.normal.locks) {
      out.push({ pos: l.pos, radius: NORMAL.lock.radius, alive: b.normal.act === 3 && b.mode !== 'phase' && b.mode !== 'dying' && l.hp > 0, key: l, hit: (damage) => {
        const r = breakLock(b, l, damage, this.chest());
        this.emit({ type: 'normal', what: r === 'gone' ? 'lock' : r === 'hit' ? 'lockHit' : 'lockShut', at: { ...l.pos }, left: locksLeft(b) });
        return r === 'gone';
      } });
    }
    const ed = b?.edge;
    if (ed && b && b.mode !== 'dormant' && b.mode !== 'intro' && b.mode !== 'dying' && b.mode !== 'dead') {
      // The breakers on the pylons (once he's cut them open), and his bits in the air
      if (ed.split) ed.pylons.forEach((k, i) => out.push({ pos: k.breaker, radius: EDGE.breaker.radius, alive: k.state === 'live' || k.state === 'spent', key: k, hit: () => {
        if (!breakerReady(ed, i)) this.emit({ type: 'breakerDead', pylon: i, at: { ...k.breaker } });
        else throwBreaker(b, i);
        return false;
      } }));
      for (const k of ed.bits) out.push({ pos: k.pos, radius: EDGE.bits.radius, alive: k.state === 'aim' || k.state === 'fly' || k.state === 'stuck', key: k, hit: (damage) => {
        if (!hitBit(k, damage)) return false;
        this.emit({ type: 'bitBroke', at: { ...k.pos } });
        if (k.drop) this.dropHealth({ x: k.pos.x, y: Math.max(k.pos.y, b.edge!.floorY + 0.6), z: k.pos.z });
        return true;
      } });
    }
    // RAY's tower: watchers, fuses, mirrors to turn; and in the dark, its reflections
    const w = this.watching;
    if (w && (!b || b.mode === 'dormant')) {
      for (const k of w.watchers) out.push({ pos: { x: k.pos.x, y: k.pos.y + 1.1, z: k.pos.z }, radius: WATCH.watcher.radius, alive: k.alive, key: k, hit: (damage) => {
        const r = hitWatcher(k, damage, this.player.pos), at = watcherEye(k);
        if (r === 'glanced') this.emit({ type: 'guarded', at, shield: true });
        else if (r === 'hit') this.emit({ type: 'enemyHit', at, dmg: damage, key: k });
        else this.watcherDown(at, false);
        return r === 'broke';
      } });
      w.spec.fuses.forEach((at, i) => out.push({ pos: at, radius: WATCH.fuse.radius, alive: w.fuses[i] <= 0, key: at, hit: () => {
        w.fuses[i] = WATCH.fuse.out;
        this.emit({ type: 'fuseOut', at: { ...at }, fuse: i });
        return true;
      } }));
      (w.spec.beam?.mirrors ?? []).forEach((m, i) => out.push({ pos: m.at, radius: WATCH.beam.mirror, alive: !w.beam!.open, key: m, hit: () => {
        if (turnMirror(w, i)) this.emit({ type: 'mirrorTurned', at: { ...m.at }, i });
        return false;
      } }));
    }
    for (const k of b?.ray?.copies ?? []) out.push({ pos: k.pos, radius: RAY.radius, alive: k.alive && b!.mode === 'hunt', key: k, hit: () => {
      if (!popReflection(k)) return false;
      this.emit({ type: 'ray', what: 'pop', at: { ...k.pos } });
      return true;
    } });
    for (const pod of b?.face?.pods ?? []) out.push({ pos: pod.pos, radius: pod.anchor ? FACE.anchorRadius : FACE.pods.radius, alive: pod.alive, key: pod, hit: () => this.hitPod(pod) });
    // LURE: all scales. Shots ring off it
    const lure = this.deep?.lure;
    if (lure && (!b || b.mode === 'dormant')) out.push({ pos: lure.pos, radius: DEEP.lure.radius * 0.85, alive: lure.mode !== 'sleep', key: lure, hit: () => {
      this.emit({ type: 'shotWall', at: { ...lure.pos } });
      return false;
    } });
    // FOG's marsh: its lanterns, its lures, the bell
    const g = this.glow;
    if (g && (!b || b.mode === 'dormant')) {
      for (const l of g.lamps) out.push({ pos: l.at, radius: GLOW.hit, alive: !l.lit || l.left < GLOW.fade + 3, key: l, hit: () => {
        if (lightLamp(l)) this.emit({ type: 'glow', what: 'lit', at: { ...l.at } });
        return false;
      } });
      g.spec.lures.forEach((at, i) => out.push({ pos: at, radius: GLOW.lure.radius, alive: g.lures[i].back <= 0, key: at, hit: () => {
        if (popLure(g, i)) this.emit({ type: 'glow', what: 'pop', at: { ...at } });
        return true;
      } }));
      if (g.spec.bell) out.push({ pos: g.spec.bell, radius: 1.3, alive: true, key: g.spec.bell, hit: () => {
        if (g.rung < 0 && this.midOver) {
          g.rung = 0;
          this.emit({ type: 'glow', what: 'bell', at: { ...g.spec.bell! } });
          this.cullGroup('bellgate', 'broken', { ...g.spec.bell! });
        }
        return false;
      } });
    }
    const f = b?.fog;
    if (f && b) {
      for (const i of [0, 1] as const) out.push({ pos: f.hands[i].pos, radius: FOG.hand.radius, alive: handSolid(b, i), key: f.hands[i], hit: (dmg) => {
        const broke = hitHand(b, i, dmg);
        this.chargeUltra(dmg * OVERDRIVE.perDamage);
        this.emit({ type: 'bossHit', at: { ...f.hands[i].pos }, weak: broke, dmg });
        if (broke) this.emit({ type: 'fog', what: 'handBroke', at: { ...f.hands[i].pos } });
        return broke;
      } });
      for (const k of f.shapes) out.push({ pos: { x: k.pos.x, y: k.pos.y + FOG.centreY, z: k.pos.z }, radius: FOG.white.radius, alive: k.alive, key: k, hit: () => {
        if (popShape(k)) this.emit({ type: 'fog', what: 'shapePop', at: { x: k.pos.x, y: k.pos.y + FOG.centreY, z: k.pos.z } });
        return true;
      } });
    }
    // (Before the fight they're just lanterns: no lighting them till it's woken)
    if (f && b.mode !== 'dormant' && b.mode !== 'dying' && b.mode !== 'dead') {
      f.lanterns.forEach((l, i) => out.push({ pos: l.pos, radius: FOG.lantern.radius, alive: !l.lit && !this.cinema, key: l, hit: () => {
        if (!lightLantern(f, i)) return false;
        this.emit({ type: 'lanternLit', at: { ...l.pos }, lit: f.lanterns.filter((q) => q.lit).length });
        return false;
      } }));
    }
    return out;
  }

  /** One of FACE's pods took a hit: one's enough. */
  private hitPod(pod: Pod): boolean {
    const f = this.boss?.face;
    if (!f || !pod.alive) return false;
    popPod(pod);
    this.emit({ type: 'podPopped', at: { ...pod.pos }, anchor: pod.anchor, left: f.pods.filter((q) => q.alive && q.anchor === pod.anchor).length });
    return true;
  }

  /** Damage from the player's weapons to the boss. */
  private hitBoss(damage: number, weapon: WeaponId, at: Vec3, dir?: Vec3): void {
    const b = this.boss!;
    const wasDown = b.mode === 'dive';
    const mode = b.mode;
    const r = damageBoss(b, damage, weapon, at, dir, this.player.pos, this.power);
    if (r === 'ignored') return;
    if (b.vertex && b.mode === 'dive' && !wasDown) this.emit({ type: 'vertexKnocked', at: bossCentre(b) });
    if (r === 'panel') this.emit({ type: 'panelHit', at });
    if (r === 'broke') this.emit({ type: 'panelBroke', at });
    if (r === 'guarded') {
      if (b.edge) edgeParried(b); // (keep it up and he takes his stance)
      this.emit({ type: 'guarded', at, dir, power: damage });
    }
    if (r === 'deflected') this.emit({ type: 'deflected', at, dir, power: damage });
    if (r === 'hit' || r === 'weak' || r === 'killed') this.chargeUltra(damage * OVERDRIVE.perDamage);
    if (r === 'hit' || r === 'weak') this.emit({ type: 'bossHit', at, weak: r === 'weak', dmg: damage * this.power });
    if (b.ray && b.mode === 'dazed' && (mode === 'gaze' || mode === 'hunt')) this.emit({ type: 'ray', what: mode === 'gaze' ? 'blink' : 'ambush', at: bossCentre(b) });
    if (r === 'risen') {
      // CULL doesn't fall: it rises
      this.enemyShots = [];
      for (const e of this.enemies) if (e.kind === 'hollow') e.alive = false;
      if (this.grind) this.leaveRail(false);
      this.cullAct = 3;
      this.emit({ type: 'cullRises', at: bossCentre(b) });
    }
    if (r === 'killed') {
      this.enemyShots = [];
      this.emit({ type: 'bossDefeated', at: bossCentre(b), name: bossDef(b).name, boss: b.kind });
      if (this.boltDrops) this.emit({ type: 'boltsGot', n: BOLTS.boss, at: bossCentre(b) });
    }
  }

  /** Every rail there is now: the level's, and SPLINE's (while it's up). */
  rails(): Rail[] {
    const all = this.level.rails ?? [];
    const own = this.culledRails.size ? all.filter((r) => !this.culledRails.has(r)) : all;
    // SPLINE's fight: its circuit (and its own line), and nothing else
    if (this.boss?.spline && this.boss.mode !== 'dormant') return splineRails(this.boss);
    const full = this.boss?.cull?.full;
    // CULL's final form: its frame's four edges (lit: not while it's dazed, beaten or you're dying)
    if (full && edgesLit(full) && this.boss!.mode === 'idle') return [...own, ...full.edges];
    return own;
  }

  /** On a rail: along it; jump to come off it (keeping the speed); off its end, you fly. */
  private rideRail(input: SimInput, dt: number) {
    const p = this.player, g = this.grind!;
    const none = { jumped: false, airJumped: false, landed: false, landSpeed: 0, slid: false, splash: null };
    // Across to another rail: jump with the stick to one side (round 178: the flick's gone; only a jump hops)
    const side = this.railSide(input, g);
    if (input.jumpPressed && Math.abs(side) > 0.5) {
      const plan = planHop(this.rails(), g, p.pos, side > 0 ? 1 : -1, this.tuning.gravity);
      if (plan) {
        p.vel = { ...plan.vel };
        p.jumping = false;
        this.leaveRail(true);
        this.hop = { rail: plan.rail, t: 0, time: plan.time };
        this.emit({ type: 'railHop', at: { ...p.pos }, to: { ...plan.at } });
        return { ...none, jumped: true };
      }
    }
    if (input.jumpPressed) {
      const r = stepGrind(g, 0, this.tuning.gravity);
      p.vel = { x: r.vel.x, y: Math.max(0, r.vel.y) + GRIND.jump, z: r.vel.z };
      p.jumping = true;
      this.leaveRail(true);
      return { ...none, jumped: true };
    }
    if (input.slidePressed && boostGrind(g)) this.emit({ type: 'grindBoost', at: { ...p.pos } });
    const s0 = g.s;
    const was = railHeading(g.rail, g.s);
    const r = stepGrind(g, dt, this.tuning.gravity);
    p.pos = r.pos;
    p.vel = r.vel;
    p.grounded = false;
    p.coyote = 0;
    this.fallTop = p.pos.y;
    // A grind run: the camera comes round behind you; a barrier over the rail, you crash through it
    if (this.runRules) {
      let want = Math.atan2(-r.vel.x, -r.vel.z);
      const spline = !!this.boss?.spline && this.boss.mode !== 'dormant';
      if (spline) {
        // (SPLINE's fight: the bends turn you, and you can look about: it's only drawn back to straight ahead gently)
        const turned = railHeading(g.rail, g.s) - was;
        p.yaw += Math.atan2(Math.sin(turned), Math.cos(turned));
        // (...to where the rail's going, a little way on: into the bend)
        want = railHeading(g.rail, g.s + RUN.ahead);
      }
      let d = want - p.yaw;
      while (d > Math.PI) d -= Math.PI * 2;
      while (d < -Math.PI) d += Math.PI * 2;
      p.yaw += d * (1 - Math.exp(-(spline ? RUN.followFight : RUN.follow) * dt));
    }
    // SPLINE's rail: its nodes break as you go through them
    const b = this.boss;
    if (b?.spline && g.rail === b.spline.rail) {
      for (const n of grindNodes(b, s0, g.s)) {
        const left = b.spline.nodes.filter((k) => k.alive).length;
        splineHurt(b);
        this.chargeUltra(SPLINE.nodeDamage * OVERDRIVE.perDamage);
        this.emit({ type: 'nodeBroken', at: { ...n.pos }, left });
        this.emit({ type: 'bossHit', at: { ...n.pos }, weak: true });
      }
      // The last line, to its end: through its head
      if (rodeThrough(b, g.s)) {
        this.enemyShots = [];
        this.invuln = Math.max(this.invuln, SPLINE.dyingTime);
        this.emit({ type: 'bossDefeated', at: { ...b.spline.head }, name: bossDef(b).name, boss: b.kind });
        if (this.boltDrops) this.emit({ type: 'boltsGot', n: BOLTS.boss, at: { ...b.spline.head } });
      }
    }
    // CULL's final form: up its edge, into its lens
    if (b?.cull?.full && isEdge(b.cull.full, g.rail) && atLens(g.rail, g.s, g.dir)) {
      const lens = { ...b.cull.full.lens };
      const res = cullRidden(b);
      this.leaveRail(false);
      this.chargeUltra(FULL.ride * OVERDRIVE.perDamage);
      if (res === 'inside') {
        // Through it, and in
        this.cullIn = true;
        this.enemyShots = [];
        for (const e of this.enemies) if (e.kind === 'hollow') e.alive = false;
        p.pos = { x: FIELD_MIDDLE.x, y: insideFloor(b.cull.floorY) + 0.05, z: FIELD_MIDDLE.z + 7 };
        p.vel = { x: 0, y: 0, z: 0 };
        p.yaw = 0;
        p.pitch = 0.1;
        p.flung = false;
        this.fallTop = p.pos.y;
        this.invuln = Math.max(this.invuln, 1.5);
        this.emit({ type: 'cull', what: 'inside', at: { ...p.pos } });
        return none;
      }
      // ...and down you go, onto the middle of the ring
      p.pos = { x: FIELD_MIDDLE.x, y: lens.y - FULL.lensRadius - 1.5, z: FIELD_MIDDLE.z };
      p.vel = { x: 0, y: 0, z: 0 };
      p.flung = false;
      this.fallTop = p.pos.y;
      this.emit({ type: 'lensHit', at: lens, left: b.hp });
      return none;
    }
    if (r.end) {
      p.vel = { x: r.vel.x, y: Math.max(0, r.vel.y) + GRIND.hop, z: r.vel.z };
      this.leaveRail(false);
    }
    return none;
  }

  /** The stick's sideways (-1..1) as you go along the rail: + to your right. */
  private railSide(input: SimInput, g: GrindState): number {
    const w = wishDir(this.player.yaw, input.moveX, input.moveZ);
    const { tan } = railAt(g.rail, g.s);
    const fl = Math.hypot(tan.x, tan.z) || 1;
    const f = { x: (tan.x / fl) * g.dir, z: (tan.z / fl) * g.dir };
    return w.x * -f.z + w.z * f.x;
  }

  /** A grind run's moving hazards (src/game/runHazards.ts): when each woke (trains, culled rails); which trains have
   *  already hit you (they're past you); which rails are culled (gone). Back as they were when you come back. */
  readonly hazardWoke = new Map<RunHazard, number>();
  private readonly hazardSpent = new Set<RunHazard>();
  private readonly culledRails = new Set<Rail>();

  private stepHazards(): void {
    const list = this.runRules?.hazards;
    if (!list) return;
    const p = this.player;
    for (const h of list) {
      if ((h.kind === 'train' || h.kind === 'cull') && !this.hazardWoke.has(h)) {
        if (Math.hypot(p.pos.x - h.wake.x, p.pos.y - h.wake.y, p.pos.z - h.wake.z) < h.wakeDist) {
          this.hazardWoke.set(h, this.time);
          this.emit(h.kind === 'train' ? { type: 'trainComing', at: railAt(h.rail, h.from).pos } : { type: 'railCulling', at: { ...h.rail.points[0] } });
        }
      }
      if (h.kind === 'cull' && cullState(this.hazardWoke.get(h), this.time) === 'gone') this.culledRails.add(h.rail);
    }
    if (this.invuln > 0 || this.dying > 0) return;
    const g = this.grind;
    const body = bodyBox(p.pos, g && (g.boost ?? 0) > 0 ? SLIDE_BODY : bodyOf(p));
    for (const h of list) {
      if (this.hazardSpent.has(h) || !hazardHits(h, this.hazardWoke.get(h), this.time, p.pos, body)) continue;
      if (h.kind === 'train') this.hazardSpent.add(h);
      this.hurt(RUN.crash, null);
      if (g) g.speed = g.min ?? GRIND.min;
      this.emit({ type: 'railCrash', at: { ...p.pos } });
      return;
    }
  }

  /** The barriers over a grind run's rails: through one (on a rail, kneeling low and boosting ducks you under a
   *  high one; or in the air), and you crash: hurt, and on a rail, slowed right down. */
  private crashes(): void {
    if (!this.crashBlocks.length || this.invuln > 0 || this.dying > 0) return;
    const p = this.player, g = this.grind;
    const body = bodyBox(p.pos, g && (g.boost ?? 0) > 0 ? SLIDE_BODY : bodyOf(p));
    if (!this.crashBlocks.some((b) => boxesOverlap(body, b))) return;
    this.hurt(RUN.crash, null);
    if (g) g.speed = g.min ?? GRIND.min;
    this.emit({ type: 'railCrash', at: { ...p.pos } });
  }

  /**
   * A grind run: is a chaser's bomb fair here? Only if there's a rail next to it to hop to (2 to 5 m across, not
   * far up or down) that runs on clear of its ends, and of any barrier, a good way both sides of where it lands.
   */
  private fairMark(m: Vec3): boolean {
    const gap = RUN.markClear;
    return this.rails().some((r) => {
      const n = nearestOnRail(r, m);
      if (n.flat < 2 || n.flat > 5 || Math.abs(n.pos.y - m.y) > 5 || n.s < gap || n.s > railLength(r) - gap) return false;
      // (clear of barriers along it, a good way both sides)
      for (let s = n.s - gap; s <= n.s + gap; s += 1.5) {
        const q = railAt(r, s).pos;
        if (this.crashBlocks.some((b) => q.x > b.min.x - 0.5 && q.x < b.max.x + 0.5 && q.z > b.min.z - 0.5 && q.z < b.max.z + 0.5 && q.y + 2 > b.min.y && q.y - 0.5 < b.max.y)) return false;
      }
      return true;
    });
  }

  /**
   * SPLINE's fight: a straight jump goes round the bend with the rail you jumped from (at this speed a straight line
   * would leave you well off it), so you come down on it. Hold the stick to a side and it lets you go. True while it has you.
   */
  private bendJump(rails: readonly Rail[], input: SimInput, dt: number): boolean {
    const r = this.lastRail, p = this.player;
    if (!this.boss?.spline || this.boss.mode === 'dormant' || !r || !rails.includes(r)) return false;
    const n = nearestOnRail(r, p.pos);
    const above = p.pos.y - n.pos.y;
    if (n.flat > RUN.bend.within || above < -1.5 || above > RUN.bend.over || (!r.closed && (n.s < 0.5 || n.s > railLength(r) - 1))) return false;
    const { tan } = railAt(r, n.s), l = Math.hypot(tan.x, tan.z) || 1;
    const side = wishDir(p.yaw, input.moveX, input.moveZ);
    if (Math.abs(side.x * -tan.z + side.z * tan.x) / l > 0.5) return false;
    const v = Math.max(RUN.bend.min, Math.hypot(p.vel.x, p.vel.z)), k = 1 - Math.exp(-RUN.bend.pull * dt);
    // (your view goes round with it: by how far along it you've come since the last step)
    const turned = railHeading(r, n.s) - railHeading(r, n.s - v * dt);
    p.yaw += Math.atan2(Math.sin(turned), Math.cos(turned));
    p.vel.x = (tan.x / l) * v;
    p.vel.z = (tan.z / l) * v;
    p.pos.x += (n.pos.x - p.pos.x) * k;
    p.pos.z += (n.pos.z - p.pos.z) * k;
    return true;
  }

  /** How far your view's been tipped with SPLINE's line (radians), on top of where you look. */
  private lean = 0;
  /** On SPLINE's own line your view tips with it, up its climb and down its dive (and back level off it), so you see
   *  what's on it, and what's at the end of it. */
  private leanDown(dt: number): void {
    const s = this.boss?.spline, g = this.grind;
    let want = 0;
    if (s?.rail && g?.rail === s.rail) want = Math.asin(Math.max(-1, Math.min(1, railAt(g.rail, g.s + 5).tan.y))) * 0.8;
    else if (!this.lean) return;
    const was = this.lean;
    this.lean += (want - was) * (1 - Math.exp(-3.5 * dt));
    if (!want && Math.abs(this.lean) < 1e-4) this.lean = 0;
    this.player.pitch += this.lean - was;
  }

  /** A grind run: falling, you're drawn across toward the rail under you (it's hard to fall between them). */
  private railMagnet(rails: readonly Rail[], dt: number): void {
    const p = this.player;
    let best: { x: number; z: number; d: number } | null = null;
    for (const r of rails) {
      const n = nearestOnRail(r, p.pos);
      const below = p.pos.y - n.pos.y;
      if (inGap(r, n.s) || n.flat > RUN.magnet || n.flat < 0.05 || below < -0.5 || below > RUN.magnetDepth) continue;
      if (!best || n.flat < best.d) best = { x: n.pos.x, z: n.pos.z, d: n.flat };
    }
    if (!best) return;
    const k = 1 - Math.exp(-RUN.magnetPull * dt);
    p.pos.x += (best.x - p.pos.x) * k;
    p.pos.z += (best.z - p.pos.z) * k;
  }

  private leaveRail(jumped: boolean): void {
    const g = this.grind;
    if (!g) return;
    this.lastRail = g.rail;
    this.railWait = GRIND.again;
    this.player.flung = true; // (you keep your speed through the air)
    this.grind = null;
    this.lift(); // (a rail can run through things: if you come off it inside one, up out of it)
    this.emit({ type: 'grindEnd', at: { ...this.player.pos }, time: g.time, jumped });
  }

  /** VANTAGE's world: lining bridges up from their pads; loop halls. */
  private stepVantage(before: Vec3, dt: number): void {
    const p = this.player;
    const look = lookDir(p.yaw, p.pitch);
    (this.level.vantages ?? []).forEach((v, i) => {
      const t = this.vantageT[i];
      if (t >= 0) {
        if (t < 1) this.vantageT[i] = Math.min(1, t + dt / (v.quick?.settle ?? VANTAGE_VIEW.settle));
        return;
      }
      const on = onPad(v, p.pos);
      if (on && this.onVantage !== i && !v.quick) this.emit({ type: 'vantagePad', index: i });
      if (on) this.onVantage = i;
      else if (this.onVantage === i) this.onVantage = -1;
      if (!this.cinema && lookingAlong(v, p.pos, look)) {
        this.vantageT[i] = 0;
        this.restoreGroup(v.group);
        if (v.opens) this.cullGroup(v.opens);
        const m = v.bridge[Math.floor(v.bridge.length / 2)];
        this.emit({ type: 'vantageAligned', index: i, at: { x: (m.min.x + m.max.x) / 2, y: m.max.y, z: (m.min.z + m.max.z) / 2 } });
      }
    });
    // Watched and shy stones
    const eye = this.eye();
    for (const [id, t] of this.tileOut) if (t <= dt) this.tileOut.delete(id); else this.tileOut.set(id, t - dt);
    (this.level.gazes ?? []).forEach((g, gi) => {
      // (a court in tiles is only in tiles in its act)
      if (g.act && !this.tiled) {
        g.stones.forEach((_, i) => { this.gazeOn[gi][i] = false; this.cullGroup(`${g.group}${i}`, 'hidden'); });
        return;
      }
      g.stones.forEach((b, i) => {
        const out = this.tileOut.has(`${g.group}${i}`);
        const want = this.cinema ? this.gazeOn[gi][i] : !out && gazeWants(g, b, eye, look);
        if (out) this.gazeWrong[gi][i] = GAZE.linger;
        const on = this.gazeOn[gi][i];
        if (want === on) {
          this.gazeWrong[gi][i] = 0;
          return;
        }
        const id = `${g.group}${i}`;
        if (want) {
          // Back at once (but not into you)
          if (boxesOverlap(bodyBox(p.pos, bodyOf(p)), b)) return;
          this.gazeOn[gi][i] = true;
          this.gazeWrong[gi][i] = 0;
          this.restoreGroup(id);
          this.emit({ type: 'gazeStone', on: true, shy: g.shy, at: { x: (b.min.x + b.max.x) / 2, y: b.max.y, z: (b.min.z + b.max.z) / 2 } });
        } else if ((this.gazeWrong[gi][i] += dt) >= GAZE.linger) {
          this.gazeOn[gi][i] = false;
          this.gazeWrong[gi][i] = 0;
          this.cullGroup(id, 'hidden');
          this.emit({ type: 'gazeStone', on: false, shy: g.shy, at: { x: (b.min.x + b.max.x) / 2, y: b.max.y, z: (b.min.z + b.max.z) / 2 } });
        }
      });
    });
    this.updateIllusion(dt, eye, look);
    (this.level.loops ?? []).forEach((l, i) => {
      if (this.loopsPassed.has(i)) return;
      const r = crossLoop(l, before, p.pos, p.yaw);
      if (r === 'through') {
        this.loopsPassed.add(i);
        if (l.door) this.cullGroup(l.door);
        this.emit({ type: 'loopThrough', index: i });
      } else if (r === 'looped') {
        // Back to its start: the same hall, so you can't tell
        p.pos[l.axis] -= l.dir * l.back;
        this.fallTop = Math.max(this.fallTop, p.pos.y);
        this.emit({ type: 'looped', n: ++this.loopCount });
      }
    });
  }

  /** VANTAGE's world, as it's found: its bridges in bits, its watched stones gone (nobody's looking yet) and its shy
   *  ones there; its toys, its mannequins, its glass, its fold. */
  /** The set being struck (Mission 9), if this is it. */
  cosmos: CosmosState | null = null;
  private cosmosRoad = new Map<string, Vec3>();
  private startCosmos(): void {
    const q = this.level.cosmos;
    if (!q) return;
    this.cosmos = createCosmos(q);
    this.cosmosRoad = new Map(this.level.blocks.filter((b) => b.group?.startsWith(q.frame.tiles)).map((b) => [b.group!, { x: (b.min.x + b.max.x) / 2, y: b.max.y, z: (b.min.z + b.max.z) / 2 }]));
    this.cullAct = 1;
    this.cullIn = false;
    for (const d of q.deletes) for (const g of d.come) this.cullGroup(g, 'hidden');
  }
  private updateCosmos(dt: number): void {
    const c = this.cosmos, p = this.player;
    if (!c || this.dying > 0 || (this.boss && this.boss.mode !== 'dormant')) return;
    const was = c.light, at = { ...p.pos };
    const o = stepCosmos(c, dt, {
      feet: p.pos, chest: this.chest(), tall: bodyOf(p).hi.y, ghost: ghosted(this.clipDash), safe: this.invuln > 0,
      road: [...this.cosmosRoad].map(([group, q]) => ({ group, at: q })), sees: (from) => this.sight(from, this.chest()).clear,
    });
    for (const g of o.gone) this.cullGroup(g);
    for (const g of o.come) { this.restoreGroup(g); this.emit({ type: 'cosmos', what: 'span', at }); }
    if (o.changed) this.updateSolids();
    if (o.thrown) this.emit({ type: 'cosmos', what: 'panel', at: o.thrown.axis === 'x' ? { x: o.thrown.at, y: at.y, z: at.z } : { x: at.x, y: at.y, z: o.thrown.at } });
    if (o.by) this.emit({ type: 'cosmos', what: 'by', at });
    if (o.rolling) this.emit({ type: 'cosmos', what: 'rolling', at });
    if (o.arrived) this.emit({ type: 'cosmos', what: 'arrived', at });
    if (o.shutter) this.emit({ type: 'cosmos', what: o.shutter, at: { ...c.spec.shutter.eye } });
    if (o.hit) {
      this.emit({ type: 'cosmos', what: 'hit', at });
      this.hurt(PANEL.damage, null);
    }
    if (o.burnt) {
      this.emit({ type: 'cosmos', what: 'burnt', at });
      this.hurt(COSMOS.shutter.damage, c.spec.shutter.eye);
    }
    if (c.light !== was) {
      this.retune();
      this.emit({ type: 'cosmos', what: c.light ? 'light' : 'heavy', at });
    }
  }
  /** You've hit one of CULL's pictures of itself: it goes off. */
  private hitPicture(at: Vec3): boolean {
    const b = this.boss, q = b?.cull ? pictureAt(b, at) : null;
    if (!b || !q) return false;
    this.enemyShots.push(...burstPicture(q, this.chest()));
    this.updateSolids();
    this.emit({ type: 'cull', what: 'wrong', at: { x: q.at.x, y: q.at.y + CULL.centreY, z: q.at.z } });
    return true;
  }

  private startVantage(): void {
    const level = this.level, q = level.illusions;
    this.vantageT = (level.vantages ?? []).map(() => -1);
    for (const v of level.vantages ?? []) this.cullGroup(v.group, 'hidden');
    this.gazeOn = (level.gazes ?? []).map((g) => g.stones.map(() => g.shy && !g.act));
    this.gazeWrong = (level.gazes ?? []).map((g) => g.stones.map(() => 0));
    (level.gazes ?? []).forEach((g) => { if (!g.shy || g.act) g.stones.forEach((_, i) => this.cullGroup(`${g.group}${i}`, 'hidden')); });
    this.loopsPassed.clear();
    this.loopCount = 0;
    this.stairs = 0;
    if (!q) return;
    this.toys = q.toys.map(createToy);
    this.marksSet = q.marks.map(() => false);
    for (const m of q.marks) if (m.bridge) this.cullGroup(m.opens, 'hidden');
    this.models = q.models.map(createModel);
    this.posed = q.poses.map(() => false);
    this.freshRun();
    this.updateSolids();
  }

  /** The glass and the fold, as they start (you've gone back to before them). */
  private freshRun(): void {
    const q = this.level.illusions;
    if (!q) return;
    for (const t of this.toys) t.held = false;
    this.tileOut.clear();
    if (this.culled.has('courtFloor')) this.restoreGroup('courtFloor');
    // Mannequins not on their marks go back to theirs
    this.models = this.models.map((m) => (m.set ? m : createModel(m.spec)));
    this.glass = createGlass(q.glass);
    q.glass.stones.forEach((_, i) => this.cullGroup(`${q.glass.group}${i}`, 'hidden'));
    this.fold = createFold(q.fold);
    q.fold.pieces.forEach((_, i) => { if (this.culled.has(`${q.fold.group}${i}`)) this.restoreGroup(`${q.fold.group}${i}`); });
    (this.level.vantages ?? []).forEach((v, i) => {
      if (!v.quick) return;
      this.vantageT[i] = -1;
      this.cullGroup(v.group, 'hidden');
      if (v.opens && this.culled.has(v.opens)) this.restoreGroup(v.opens);
    });
    this.updateSolids();
  }

  toys: Toy[] = [];
  models: Model[] = [];
  glass: Glass | null = null;
  fold: Fold | null = null;
  /** Which marks have their toy, and which have their mannequin. */
  marksSet: boolean[] = [];
  posed: boolean[] = [];
  /** Times round the endless stair. */
  private stairs = 0;
  /** Tiles of VANTAGE's court knocked out: seconds till each can be there again. */
  private readonly tileOut = new Map<string, number>();
  /** The act of VANTAGE's fight you've got to: a fresh go starts there. */
  vantageAct: 1 | 2 | 3 | 4 = 1;
  get heldToy(): Toy | null { return this.toys.find((t) => t.held) ?? null; }
  /** VANTAGE, in your hand. */
  get handful(): boolean { return this.boss?.penrose?.away?.held != null && this.boss.mode === 'away'; }
  /** VANTAGE's court is in tiles. */
  get tiled(): boolean { const b = this.boss; return !!b?.penrose && b.penrose.act === 3 && !b.penrose.shift && (b.mode === 'idle' || b.mode === 'volley' || b.mode === 'reorient'); }

  /** What the use button would do here to something that's as big as it looks. */
  get illusionUse(): 'grab' | 'drop' | 'tooBig' | 'pick' | 'dash' | null {
    if (!this.toys.length || this.cinema || this.dying > 0) return null;
    if (this.heldToy) return 'drop';
    if (this.handful) return this.boss!.penrose!.away!.held! > 0.5 ? 'dash' : null;
    const eye = this.eye(), look = lookDir(this.player.yaw, this.player.pitch);
    if (this.boss?.penrose && penroseInReach(this.boss, eye, look)) return 'pick';
    if (!this.toyRoom()) return null;
    const t = toyAt(this.toys, eye, look, this.solids);
    return !t || this.standingOn(t.toy) ? null : t.tooBig ? 'tooBig' : 'grab';
  }
  private toyRoom(): boolean {
    const r = this.toys[0].spec.room, p = this.player.pos;
    return p.x > r.min.x && p.x < r.max.x && p.z > r.min.z && p.z < r.max.z && p.y > r.min.y && p.y < r.max.y;
  }
  private standingOn(t: Toy): boolean {
    const p = this.player.pos;
    return Math.abs(p.y - t.box.max.y) < 0.1 && p.x > t.box.min.x - 0.35 && p.x < t.box.max.x + 0.35 && p.z > t.box.min.z - 0.35 && p.z < t.box.max.z + 0.35;
  }

  private useIllusion(): boolean {
    const what = this.illusionUse;
    if (!what) return false;
    const eye = this.eye(), look = lookDir(this.player.yaw, this.player.pitch);
    if (what === 'drop') {
      const t = this.heldToy!;
      if (!t.fits) { this.emit({ type: 'toy', what: 'nowhere', at: toyMid(t), size: t.size }); return true; }
      t.held = false;
      this.updateSolids();
      this.emit({ type: 'toy', what: 'drop', at: toyMid(t), size: t.size });
    } else if (what === 'dash') {
      if (dashPenrose(this.boss!)) this.emit({ type: 'whooshed', at: this.chest() });
    } else if (what === 'pick') {
      takePenrose(this.boss!);
      this.emit({ type: 'vantageCue', what: 'taken', at: penroseCentre(this.boss!) });
    } else {
      const t = toyAt(this.toys, eye, look, this.solids)!.toy;
      if (what === 'tooBig') { this.emit({ type: 'toy', what, at: toyMid(t), size: t.size }); return true; }
      grabToy(t, eye);
      this.updateSolids();
      this.emit({ type: 'toy', what: 'grab', at: toyMid(t), size: t.size });
    }
    return true;
  }

  /** Toys held and falling, marks; mannequins; the endless stair; the glass; the fold. */
  private updateIllusion(dt: number, eye: Vec3, look: Vec3): void {
    const q = this.level.illusions;
    if (!q || this.cinema || this.dying > 0) return;
    const p = this.player, you = bodyBox(p.pos, bodyOf(p));
    for (const t of this.toys) {
      if (t.held) {
        holdToy(t, eye, look, this.solids, you);
        if (!this.toyRoom()) { t.held = false; t.box.min.y = t.box.max.y = -999; this.updateSolids(); } // (it stays in its room)
        else continue;
      }
      const what = stepToy(t, dt, this.solids, you);
      if (what) this.emit({ type: 'toy', what, at: toyMid(t), size: t.size });
      q.marks.forEach((m, i) => {
        if (this.marksSet[i]) return;
        const on = onMark(m, t);
        if (on === 'set') {
          this.marksSet[i] = true;
          if (m.bridge) this.restoreGroup(m.opens);
          else this.cullGroup(m.opens);
          this.emit({ type: 'toy', what: 'set', at: toyMid(t), size: t.size });
        } else if (on === 'light' && what === 'land') this.emit({ type: 'toy', what: 'light', at: toyMid(t), size: t.size });
      });
    }
    const marks = q.poses.map((k, i) => ({ ...k, done: this.posed[i] }));
    for (const m of this.models) {
      if (m.set || Math.abs(m.pos.z - p.pos.z) > 60 || Math.abs(m.pos.y - p.pos.y) > 8) continue;
      const clear = (a: Vec3, b: Vec3) => {
        const d = { x: b.x - a.x, y: b.y - a.y, z: b.z - a.z };
        return !this.solids.some((k) => k !== m.box && (rayVsBox(a, d, k, 1) ?? 2) < 0.97);
      };
      const seen = watching(m, eye, look, clear), was = m.watched;
      const what = stepModel(m, dt, p.pos, seen, marks, this.solids);
      if (m.awake && seen && !was) this.emit({ type: 'model', what: 'still', at: { ...m.pos } });
      if (!what) continue;
      if (what === 'touch') this.hurt(MODEL.damage, m.pos);
      this.emit({ type: 'model', what, at: { ...m.pos } });
      if (what === 'set') {
        const i = q.poses.findIndex((k, n) => !this.posed[n] && k.at.x === m.pos.x && k.at.z === m.pos.z);
        this.posed[i] = marks[i].done = true;
        const gate = q.poses[i].gate;
        if (q.poses.every((k, n) => k.gate !== gate || this.posed[n])) {
          this.cullGroup(gate);
          this.emit({ type: 'model', what: 'gate', at: { ...m.pos } });
        }
      }
    }
    const up = climbStair(q.stair, p.pos);
    if (up) {
      p.pos.y += up.by;
      this.fallTop = p.pos.y;
      this.emit({ type: 'stair', n: up.out ? 0 : ++this.stairs, out: up.out });
    }
    const g = this.glass;
    if (g && Math.abs(p.pos.y - g.pos.y) < 40) {
      const was = g.on;
      for (const c of stepGlass(g, dt, p.pos, eye, look)) {
        const b = g.spec.stones[c.i], id = `${g.spec.group}${c.i}`;
        if (c.on) this.restoreGroup(id);
        else this.cullGroup(id, 'hidden');
        this.emit({ type: 'glass', what: c.on ? 'on' : 'off', at: { x: (b.min.x + b.max.x) / 2, y: b.max.y, z: (b.min.z + b.max.z) / 2 } });
      }
      if (g.on && !was) this.emit({ type: 'glass', what: 'start', at: { ...g.pos } });
    }
    const f = this.fold;
    if (f && (f.on || p.pos.z < q.fold.area.max.z)) {
      const end = f.gone >= f.spec.pieces.length;
      const o = stepFold(f, dt, p.pos);
      if (o.started) this.emit({ type: 'fold', what: 'start', at: { ...p.pos } });
      for (const i of o.folded) {
        const b = f.spec.pieces[i];
        this.cullGroup(`${f.spec.group}${i}`, 'hidden');
        this.emit({ type: 'fold', what: 'piece', at: { x: (b.min.x + b.max.x) / 2, y: b.max.y, z: (b.min.z + b.max.z) / 2 } });
      }
      for (const at of o.aimed) this.emit({ type: 'fold', what: 'aim', at });
      for (const at of o.fell) this.emit({ type: 'fold', what: 'fell', at });
      if (o.hit) { this.hurt(FOLD.strike.damage, null); this.emit({ type: 'fold', what: 'hit', at: o.hit }); }
      if (!end && f.gone >= f.spec.pieces.length) this.emit({ type: 'fold', what: 'end', at: { ...p.pos } });
    }
  }

  /** In SPLINE's roundhouse (the spurs start from its open end). */
  private inYard(b: Boss): boolean {
    const p = this.player.pos, z = p.z - (b.pos.z + SPLINE.spur);
    return Math.abs(p.x - b.pos.x) < 22 && z > -1 && z < 22 && this.player.grounded;
  }

  /** In VANTAGE's court. */
  private inCourt(b: Boss): boolean {
    const p = this.player.pos;
    return Math.hypot(p.x - b.pos.x, p.z - b.pos.z) < 24 && Math.abs(p.y - b.pos.y) < 4;
  }

  /** In SCALE's plaza (where it waits). */
  private inPlaza(b: Boss): boolean {
    const s = b.scale!, p = this.player.pos;
    return p.x > s.min.x + 2 && p.x < s.max.x - 2 && p.z > s.min.z + 2 && p.z < s.max.z - 2;
  }

  /** Whether there's ground (that hasn't been deleted) under a point, to stand on. */
  private groundUnder(q: Vec3): boolean {
    return this.solidsNow.some((b) => q.x > b.min.x && q.x < b.max.x && q.z > b.min.z && q.z < b.max.z && b.max.y <= q.y + 0.6 && b.max.y > this.level.killY);
  }

  /**
   * The checkpoint's ground may have gone since you reached it: coming back there would only drop you into
   * the abyss again, and again. So you come back at the nearest checkpoint that's still standing.
   */
  private standingCheckpoint(): void {
    if (this.groundUnder(this.checkpoint.spawn)) return;
    const near = this.checkpoint.spawn;
    let best: Level['checkpoints'][number] | null = null;
    let bestD = Infinity;
    for (const cp of this.level.checkpoints) {
      if (!this.groundUnder(cp.spawn)) continue;
      const d = Math.hypot(cp.spawn.x - near.x, cp.spawn.z - near.z);
      if (d < bestD) {
        best = cp;
        bestD = d;
      }
    }
    if (best) this.checkpoint = best;
  }

  private placeAtCheckpoint(): void {
    if (!this.collapse?.on && !this.level.grindRun) this.standingCheckpoint(); // (the collapse puts its own floor back, below; a grind run's are over rails)
    const cp = this.checkpoint;
    const p = this.player;
    p.pos = { ...cp.spawn };
    p.vel = v3();
    this.grind = null;
    this.hop = null;
    this.lean = 0;
    this.hazardWoke.clear();
    this.hazardSpent.clear();
    this.culledRails.clear();
    p.yaw = cp.yaw;
    p.pitch = 0;
    p.stun = 0;
    if (this.springs) resetSprings(this.springs);
    if (this.deep) resetDeep(this.deep, p.pos);
    if (this.web?.hunter && this.web.hunter.mode !== 'gone' && this.web.hunter.mode !== 'sleep') Object.assign(this.web.hunter, { mode: 'stalk', t: 0, x: p.pos.x, z: p.pos.z - 14, a: 0 });
    if (this.glow) resetGlow(this.glow);
    for (const c of this.cubes) c.held = false;
    this.freshRun();
    if (this.collapse?.on) {
      resetCollapse(this.collapse, cp.spawn.z);
      this.updateSolids();
    }
    if (this.sheets.length) {
      for (const q of this.sheets) resetSheet(q);
      this.updateSolids();
    }
  }

  /** Off SPLINE's circuit: back over it where you fell, going (the fight goes on). */
  private backOnCircuit(b: Boss): void {
    const p = this.player, back = splineReturn(b);
    this.grind = null;
    this.hop = null;
    this.line = null;
    p.pos = back.pos;
    p.vel = back.vel;
    p.yaw = back.yaw;
    p.pitch = 0;
    this.lean = 0;
    p.stun = 0;
    p.flung = true;
    p.airJumps = p.maxAirJumps;
    this.invuln = INVULN_TIME * 1.5;
  }

  /** Takes damage unless blinking. `from` is where the hit came from, for knockback. */
  /** `light`: it's light (being caught in RAY's tower): it goes straight through the shell. */
  hurt(amount: number, from: Vec3 | null, ignoreInvuln = false, light = false): void {
    if (this.dying > 0 || this.finale) return;
    if (this.invuln > 0 && !ignoreInvuln) return;
    if (this.upgrades.has('plating')) amount = plated(amount, this.maxHp);
    amount = hitTakes(amount, this.maxHp, this.rules.taken);
    if (this.walker) amount = walkerHit(amount); // its armour takes the most of it
    // The Aegis Shell takes what it can first
    if (this.tools.has('aegisShell') && !light) {
      this.shellWait = this.upgrades.has('aegisCells') ? UPGRADE.shellWait : SHELL.wait;
      if (this.shell > 0) {
        const took = Math.min(this.shell, amount);
        this.shell -= took;
        amount -= took;
        this.emit({ type: 'shellHit', amount: took, broke: this.shell === 0 });
      }
    }
    this.hp = Math.max(0, this.hp - amount);
    this.invuln = INVULN_TIME;
    if (amount > 0) {
      this.healing = 0;
      this.emit({ type: 'hurt', amount, ...(from ? { from: { ...from } } : {}) });
      this.chargeUltra(amount * OVERDRIVE.perHurt);
    }
    const p = this.player;
    // (a grind run: no shove, ever: it could turn you round, back down the line or off it)
    if (from && !this.runRules) {
      let dx = p.pos.x - from.x, dz = p.pos.z - from.z;
      const d = Math.hypot(dx, dz) || 1;
      dx /= d; dz /= d;
      p.vel.x = dx * KNOCKBACK.speed;
      p.vel.z = dz * KNOCKBACK.speed;
      p.vel.y = Math.max(p.vel.y, KNOCKBACK.lift);
      p.grounded = false;
      p.jumping = false;
      p.stun = KNOCKBACK.stun;
    }
    if (this.hp === 0) {
      this.endOverdrive();
      this.dying = DEATH_TIME;
      this.emit({ type: 'died', at: this.chest() });
    }
  }

  private respawnAfterDeath(): void {
    this.rewindSweep();
    this.hp = this.maxHp;
    if (this.tools.has('aegisShell')) this.shell = this.maxShell;
    this.healing = 0;
    this.invuln = INVULN_TIME;
    this.resetActors();
    this.placeAtCheckpoint();
    this.emit({ type: 'respawned' });
  }

  /** Deletes a cull group from the world the moment nothing of it is in view (now, if it isn't). */
  cullWhenUnseen(group: string): void {
    if (!this.culled.has(group)) this.cullPending.add(group);
  }

  /** Brings a deleted group back. */
  /**
   * A boss fight's starting: the way in shuts behind you (a door's already locked; an arena with a seal
   * puts it up, and if you're standing in it you're nudged in to the boss's side), and every machine still
   * about leaves, shots and all. None is placed in an arena, so they're all strays that would wander in
   * (and the spawners are already quiet once a boss is awake).
   */
  private closeArena(b: Boss): void {
    const p = this.player;
    const seal = this.level.blocks.filter((k) => k.group === SEAL);
    if (seal.length) {
      this.restoreGroup(SEAL);
      for (const k of seal) {
        if (!boxesOverlap(bodyBox(p.pos, bodyOf(p)), k)) continue;
        // Out of it, on the boss's side, along its thin way
        const thinX = k.max.x - k.min.x < k.max.z - k.min.z;
        const r = PLAYER_BODY.hi.x + 0.05;
        if (thinX) p.pos.x = b.spawn.x < k.min.x ? k.min.x - r : k.max.x + r;
        else p.pos.z = b.spawn.z < k.min.z ? k.min.z - r : k.max.z + r;
      }
    }
    let gone = 0;
    for (const e of this.enemies) {
      if (!e.alive) continue;
      e.alive = false;
      gone++;
    }
    this.enemyShots = [];
    if (gone) this.emit({ type: 'arenaCleared', n: gone });
  }

  restoreGroup(group: string): void {
    if (!this.culled.delete(group)) return;
    this.emit({ type: 'restored', group });
    this.updateSolids();
  }

  /** Sets the cut going (from the mission's opening). */
  startSweep(): void {
    const w = this.sweep;
    if (!w || w.on) return;
    w.on = true;
    this.emit({ type: 'sweepStart' });
  }

  /** The cut, each step: it comes on along the way; a section trembles, then goes (and you with it, if you're on it). */
  private updateSweep(dt: number): void {
    const w = this.sweep;
    if (!w?.on) return;
    // (Not while a boss is awake: it's done with by then)
    if (this.boss && this.boss.mode !== 'dormant') return;
    const r = stepSweep(w, dt, along(w.spec, this.player.pos), (id) => (id === 'mini' ? this.midOver : this.fired.has(id)));
    if (r.warn) this.emit({ type: 'sweepWarn', groups: [...r.warn.groups] });
    for (const gone of r.gone) {
      for (const g of gone.groups) this.cullGroup(g, 'cut');
      this.emit({ type: 'sweepGone', groups: [...gone.groups] });
    }
  }

  /** Back to a checkpoint: the way's put back from a little behind it, and the cut waits a moment. */
  private rewindSweep(): void {
    if (this.cosmos) { rewindCosmos(this.cosmos); this.updateSolids(); }
    const w = this.sweep;
    if (!w?.on) return;
    // (The vending machines and the loose slabs still ahead are whole again)
    const back = [...resetSweep(w, along(w.spec, this.checkpoint.spawn)), ...this.looseAt.keys()];
    this.looseAt.clear();
    for (const g of back) {
      if (g.startsWith('vend') && this.barricades.get(g)! <= 0) continue;
      if (!this.culled.delete(g)) continue;
      this.emit({ type: 'restored', group: g });
    }
    this.updateSolids();
  }

  /** Loose slabs: a moment after you're on one, it goes; a while later it's back. By group: how long you've been
   *  on it (> 0), or how long till it's back (< 0). */
  private readonly looseAt = new Map<string, number>();
  private updateLoose(dt: number): void {
    const loose = (this.looseBlocks ??= this.level.blocks.filter((b) => b.loose));
    if (!loose.length) return;
    const p = this.player;
    if (p.grounded) {
      const r = PLAYER_BODY.hi.x;
      for (const b of loose) {
        if (this.looseAt.has(b.group!) || this.culled.has(b.group!)) continue;
        if (Math.abs(b.max.y - p.pos.y) > 0.05 || p.pos.x + r < b.min.x || p.pos.x - r > b.max.x || p.pos.z + r < b.min.z || p.pos.z - r > b.max.z) continue;
        this.looseAt.set(b.group!, 1e-6);
        this.emit({ type: 'looseShake', group: b.group!, at: { ...p.pos } });
      }
    }
    for (const [g, t] of [...this.looseAt]) {
      if (t > 0) {
        if (t + dt < LOOSE.hold) this.looseAt.set(g, t + dt);
        else {
          this.looseAt.set(g, -LOOSE.back);
          this.cullGroup(g, 'cut');
        }
      } else if (t + dt < 0) this.looseAt.set(g, t + dt);
      else {
        // (Not if the cut's been through since)
        this.looseAt.delete(g);
        const w = this.sweep;
        if (!w || w.spec.sections.findIndex((k) => k.groups.includes(g)) >= w.i) this.restoreGroup(g);
      }
    }
  }
  private looseBlocks: Block[] | undefined;

  /** The wire's surface under your feet (a cloth, a face, MESH's sheet): a small plate of it to stand on. */
  private wirePlate(dt: number): { plate: Block; lift: number } | null {
    const p = this.player, w = this.web, b = this.boss;
    let s = w ? webSurface(w, p.pos) : null;
    let lift = 0;
    if (w && s?.cloth) {
      const t = w.t;
      w.t = t - 0.02;
      lift = (s.y - clothHeight(w, s.cloth, p.pos.x, p.pos.z)) / 0.02;
      w.t = t;
    }
    if (b?.mesh) {
      const y = meshFloor(b, p.pos.x, p.pos.z);
      if (y !== null && y <= p.pos.y + WEB.under) s = { y, vy: 0, cloth: null };
    }
    this.onCloth = s?.cloth && p.pos.y - s.y < 0.7 ? s.cloth : null;
    if (!s) return null;
    if (p.pos.y < s.y || (p.grounded && p.vel.y <= 0.01 && p.pos.y - s.y < WEB.stick)) p.pos.y = s.y;
    void dt;
    return { plate: { kind: 'platform', unseen: true, min: { x: p.pos.x - 0.5, y: s.y - 0.3, z: p.pos.z - 0.5 }, max: { x: p.pos.x + 0.5, y: s.y, z: p.pos.z + 0.5 } }, lift };
  }
  private throwUp(v: number): void {
    const p = this.player;
    p.vel.y = Math.max(p.vel.y, v);
    p.grounded = false;
    p.coyote = 0;
    p.slide = 0;
  }
  private updateWeb(dt: number): void {
    const w = this.web, p = this.player;
    if (!w || (this.boss && this.boss.mode !== 'dormant')) return;
    const walls = webWalls(w).length;
    const o = stepWeb(w, dt, { feet: p.pos, on: this.onCloth, fired: (id) => this.fired.has(id), safe: this.dying > 0 });
    if (webWalls(w).length !== walls) this.updateSolids();
    for (const c of o.cues) this.emit({ type: 'web', what: c.what, at: c.at });
    if (o.hit) {
      this.hurt(WEB.hunter.damage, o.hit);
      if (this.dying <= 0) this.throwUp(o.throw);
    }
  }

  private startDeep(): void {
    this.deep = this.level.deep ? createDeep(this.level.deep) : null;
    this.water = this.level.water;
  }

  /** The deep: skins letting go, the flood coming up, slipstreams, LURE. */
  private updateDeep(dt: number, mine: readonly Box[]): void {
    const d = this.deep, p = this.player;
    if (!d || (this.boss && this.boss.mode !== 'dormant')) return;
    const down = (i: number) => this.cores[i]?.state === 'broken';
    // (Not while the ring's up: it waits for that)
    const rode = d.push;
    const o = stepDeep(d, dt, { feet: p.pos, chest: this.chest(), wet: p.inWater, safe: this.invuln > 0 || this.dying > 0, down: (i) => down(i) && !(d.spec.flood?.core === i && this.mini?.state === 'on'), fired: (id) => this.fired.has(id), rng: this.rng });
    if (d.water && this.water === this.level.water) {
      this.water = [...this.level.water, d.water];
      if (this.mini?.state === 'waiting') this.mini.state = 'done'; // (no fight at the bottom of that)
    }
    for (const g of o.opened) {
      const b = d.spec.skins.find((k) => k.group === g)!.box;
      this.cullGroup(g, 'lifted');
      this.emit({ type: 'skin', group: g, at: { x: (b.min.x + b.max.x) / 2, y: (b.min.y + b.max.y) / 2, z: (b.min.z + b.max.z) / 2 } });
    }
    if (o.lift > 0 && p.inWater) {
      p.vel.y = Math.max(p.vel.y, o.lift);
      p.grounded = false;
    }
    d.push = o.push;
    if (rode && !o.push && !p.inWater && !p.grounded) {
      // Out of the end of a slipstream, into the air: it throws you
      p.vel = { x: rode.x * 1.15, y: Math.max(p.vel.y, rode.y + 3), z: rode.z * 1.15 };
      p.flung = true;
      this.emit({ type: 'swim', what: 'jet', at: { ...p.pos } });
    }
    if (o.push && this.dying <= 0) {
      // Carried: the sinking stops, the stick still leans you about
      if (p.vel.y < 0) p.vel.y *= Math.max(0, 1 - dt * 12);
      moveAndCollide(p.pos, bodyOf(p), { x: o.push.x * dt, y: o.push.y * dt, z: o.push.z * dt }, mine);
    }
    if (o.broke) this.cullGroup(o.broke, 'broken', { ...d.lure!.pos });
    for (const c of o.cues) this.emit({ type: 'deep', what: c.what, at: c.at });
    if (o.hurt) this.hurt(DEEP.lure.damage, o.hurt);
  }

  private startSprings(): void {
    const spec = this.level.springs;
    this.springs = spec ? createSprings(spec) : null;
    if (spec?.sign) this.cullGroup(spec.sign.down, 'hidden'); // (the sign's still up)
  }

  /** Mission 1: VERTEX on ahead of you, what it brings down, its shockwaves over the roofs; and the coils that throw you. */
  private updateSprings(dt: number): void {
    const s = this.springs, p = this.player;
    if (!s || (this.boss && this.boss.mode !== 'dormant')) return;
    const o = stepSprings(s, dt, { feet: p.pos, grounded: p.grounded, safe: this.invuln > 0 || !!s.ride || this.dying > 0 }, (id) => this.fired.has(id));
    const chase = (what: 'hop' | 'land' | 'heavy' | 'stomp' | 'topple' | 'toppled', at: Vec3) => this.emit({ type: 'chase', what, at: { ...at } });
    if (o.landed) chase(o.breaks || o.toppling || s.beam === 'sat' ? 'heavy' : 'land', o.landed);
    if (o.hopped) chase('hop', o.hopped);
    if (o.stomped) chase('stomp', o.stomped);
    if (o.breaks) this.cullGroup(o.breaks, 'broken', { ...s.pos });
    if (o.culls) this.cullWhenUnseen(o.culls);
    if (o.toppling) {
      this.cullGroup(s.spec.sign!.up, 'hidden');
      chase('topple', s.pos);
    }
    if (o.toppled) {
      this.restoreGroup(s.spec.sign!.down);
      chase('toppled', p.pos);
    }
    if (o.pressed >= 0) this.emit({ type: 'coil', what: 'press', at: { ...s.spec.coils[o.pressed].at } });
    if (o.threw >= 0) {
      const c = s.spec.coils[o.threw], th = throwOf(c, p.pos);
      s.coils[o.threw] = 0;
      s.ride = { coil: o.threw, t: 0, time: th.time, vx: th.vx, vz: th.vz };
      p.vel = { x: th.vx, y: th.vy, z: th.vz };
      p.grounded = false;
      p.jumping = false;
      p.coyote = 0;
      p.jumpBuffer = 0;
      p.slide = 0;
      this.emit({ type: 'coil', what: c.beam ? 'fling' : 'throw', at: { ...c.at } });
      if (c.beam && s.spec.beam && !this.fired.has(s.spec.beam.fires)) {
        this.fired.add(s.spec.beam.fires);
        this.emit({ type: 'trigger', id: s.spec.beam.fires });
      }
    }
    if (o.hit) this.hurt(SPRINGS.wave.damage, o.hit);
  }

  /** RAY's tower, each step: its lights, its watchers, its great eye, the burning beam; and how seen you are. */
  private updateWatch(input: SimInput, dt: number): void {
    const w = this.watching;
    if (!w || (this.boss && this.boss.mode !== 'dormant') || this.dying > 0) return;
    // (Ringed in by the miniboss: they know where you are, and it's not the light's business)
    if (this.midOn) w.wait = Math.max(w.wait, 1);
    const p = this.player, body = bodyBox(p.pos, bodyOf(p));
    const o = stepSeen(w, dt, { chest: this.chest(), feet: p.pos, body, firing: input.fireHeld || input.firePressed || !!input.blastPressed, sight: (a, c) => this.sight(a, c) });
    if (o.warned) this.emit({ type: 'spotted', at: { ...p.pos } });
    if (o.lost) this.emit({ type: 'unseen' });
    if (o.eye) this.emit({ type: 'greatEye', what: o.eye, at: { ...w.spec.eye!.at } });
    for (const at of o.heard) this.emit({ type: 'watcherHeard', at });
    for (const at of o.burnt) this.watcherDown(at, true);
    for (const i of o.relit) this.emit({ type: 'fuseBack', at: { ...w.spec.fuses[i] }, fuse: i });
    if (o.opened) {
      this.emit({ type: 'beamHome', at: { ...w.spec.beam!.cell } });
      this.cullGroup(w.spec.beam!.gate, 'lifted');
    }
    if (o.burn && this.invuln === 0) {
      this.emit({ type: 'beamBurn', at: o.burn });
      this.hurt(WATCH.beam.damage, null);
    }
    if (o.caught) {
      this.emit({ type: 'snipe', from: { ...o.caught }, to: this.chest(), hit: true });
      this.hurt(WATCH.damage, o.caught, false, true);
      this.raiseAlarm(p.pos);
    }
  }
  private watcherDown(at: Vec3, burnt: boolean): void {
    this.emit({ type: 'watcherBroke', at, burnt });
    if (this.boltDrops) this.emit({ type: 'boltsGot', n: 4, at: { ...at } });
  }
  /** At a checkpoint: not caught since the last one? A little something for it. */
  private ghosted(): void {
    const w = this.watching;
    if (!w) return;
    if (!w.caught) {
      const p = this.player.pos, f = lookDir(this.player.yaw, 0);
      this.emit({ type: 'ghost', at: { ...p } });
      if (this.hp < this.maxHp) this.dropHealth({ x: p.x + f.x, y: p.y + 1, z: p.z + f.z });
      if (this.boltDrops) this.emit({ type: 'boltsGot', n: 10, at: { ...p } });
    }
    w.caught = false;
  }
  /** What last hurt you in RAY's fight (for the bots' reckoning). */
  hurtBy = '';
  /** RAY's last sun, sent back at it. */
  private batSun(blast: boolean): void {
    const b = this.boss, s = b?.ray?.sun;
    if (!b || !s || !s.mine) return;
    const c = this.chest(), p = this.player;
    if (!blast) {
      if (!lastSunNear(b, c)) return;
      const dx = s.pos.x - c.x, dz = s.pos.z - c.z, d = Math.hypot(dx, dz);
      if (d > 1 && (dx * -Math.sin(p.yaw) + dz * -Math.cos(p.yaw)) / d < Math.cos(BLADE.cone)) return;
    }
    sendLastSun(b);
    this.emit({ type: 'ray', what: 'lastSent', at: { ...s.pos } });
  }

  /** A ferry: off when you've stepped on it, there and it waits; you're off it and a way away, it comes back to your end. */
  private ferryAt(m: Sim['movers'][number], dt: number): number {
    const p = this.player.pos, s = m.spec, deck = m.boxes[0], mid = { x: (deck.min.x + deck.max.x) / 2, z: (deck.min.z + deck.max.z) / 2 };
    const on = p.x > deck.min.x - 0.3 && p.x < deck.max.x + 0.3 && p.z > deck.min.z - 0.3 && p.z < deck.max.z + 0.3 && p.y > deck.max.y - 0.5 && p.y < deck.max.y + 4;
    if (on) {
      m.held = Math.min(s.wait, (m.held ?? 0) + dt);
      return m.held >= s.wait ? Math.min(1, m.at + dt / s.time) : m.at;
    }
    m.held = 0;
    // (Back for you: to whichever end's nearer you)
    const a = { x: mid.x - s.by.x * m.at, z: mid.z - s.by.z * m.at }, b = { x: a.x + s.by.x, z: a.z + s.by.z };
    const end = Math.hypot(p.x - a.x, p.z - a.z) < Math.hypot(p.x - b.x, p.z - b.z) ? 0 : 1;
    return end < m.at ? Math.max(0, m.at - (dt * 4) / s.time) : m.at;
  }

  /** FOG's marsh, each step: its lights, what they draw, the dark, what comes out of it. */
  private updateGlow(dt: number): boolean {
    const g = this.glow;
    if (!g || this.dying > 0) return false;
    const b = this.boss, p = this.player;
    const o = stepGlow(g, dt, { feet: p.pos, chest: this.chest(), movers: this.movers.map((m) => ({ by: m.spec.by, at: m.at })), safe: this.midOn || (!!b && b.mode !== 'dormant') });
    for (const c of o.cues) this.emit({ type: 'glow', what: c.what, at: c.at });
    let changed = false;
    const you = this.chest();
    for (const k of this.drawnBlocks) {
      const on = drawnAt(g, { x: (k.min.x + k.max.x) / 2, y: k.max.y, z: (k.min.z + k.max.z) / 2 }, you);
      if (on === this.drawnNow.has(k)) continue;
      // (Nothing's drawn round you: it waits till you're out of its way)
      if (on && boxesOverlap(k, bodyBox(p.pos, bodyOf(p)))) continue;
      if (on) this.drawnNow.add(k);
      else this.drawnNow.delete(k);
      changed = true;
    }
    if (changed) this.updateSolids();
    if (o.hurt) {
      this.hurt(o.hurt.amount, o.hurt.back ? null : o.hurt.from, true);
      if (o.hurt.back && this.dying <= 0) { this.placeAtCheckpoint(); return true; }
    }
    return false;
  }

  /** What moves, moves (and takes you with it, if you're on it; or shoves you along, if you're in its way). */
  private stepMovers(dt: number): void {
    const p = this.player;
    for (const m of this.movers) {
      const at = m.spec.ferry ? this.ferryAt(m, dt) : moverAt(m.spec, this.time + dt), k = at - m.at;
      m.at = at;
      if (k === 0) continue;
      const d = { x: m.spec.by.x * k, y: m.spec.by.y * k, z: m.spec.by.z * k }, r = PLAYER_BODY.hi.x;
      const on = p.grounded && !this.line && m.boxes.some((b) => Math.abs(b.max.y - p.pos.y) < 0.06 && p.pos.x + r > b.min.x && p.pos.x - r < b.max.x && p.pos.z + r > b.min.z && p.pos.z - r < b.max.z);
      for (const b of m.boxes) for (const e of ['x', 'y', 'z'] as const) { b.min[e] += d[e]; b.max[e] += d[e]; }
      // (A viewport on it goes with it)
      for (const v of this.viewports?.ports ?? []) if (v && m.boxes.includes(v.host)) v.at = { x: v.at.x + d.x, y: v.at.y + d.y, z: v.at.z + d.z };
      const body = bodyBox(p.pos, bodyOf(p));
      if (on || m.boxes.some((b) => boxesOverlap(b, body))) moveAndCollide(p.pos, bodyOf(p), d, this.solidsNow.filter((b) => !m.boxes.includes(b)));
    }
  }

  /** What each of the level's slices is doing now (src/render/slices.ts draws them). */
  readonly sliceNow: SliceNow[] = [];
  /** EDGE's cuts across the way: him watching the road near you. They catch CULL's machines too. */
  private updateSlices(): void {
    const slices = this.level.slices;
    if (!slices) return;
    const p = this.player, box = bodyBox(p.pos, bodyOf(p));
    const quiet = !!this.boss && this.boss.mode !== 'dormant';
    slices.forEach((s, i) => {
      const mx = (s.a.x + s.b.x) / 2, mz = (s.a.z + s.b.z) / 2;
      const was = this.sliceNow[i]?.state;
      const near = !quiet && !this.culled.has(s.group) && Math.hypot(mx - p.pos.x, mz - p.pos.z) < SLICE.range;
      let now: SliceNow = near ? sliceAt(s, this.time) : { state: 'off' };
      // (Come near one mid-cut and it waits its turn: always a warning first)
      if (now.state === 'cut' && was !== 'warn' && was !== 'cut') now = { state: 'off' };
      this.sliceNow[i] = now;
      if (now.state !== 'cut') return;
      if (was === 'warn') this.emit({ type: 'slice', at: { x: mx, y: s.a.y + 1, z: mz }, runs: !!s.run });
      if (sliceCatches(s, now, box)) this.hurt(SLICE.damage, null);
      for (const e of this.enemies) {
        if (!e.alive || !sliceCatches(s, now, { min: { x: e.pos.x - e.radius, y: e.pos.y - e.radius, z: e.pos.z - e.radius }, max: { x: e.pos.x + e.radius, y: e.pos.y + e.radius, z: e.pos.z + e.radius } })) continue;
        if (was === 'warn' || s.run) this.hitEnemy(e, s.run ? SLICE.machine / 4 : SLICE.machine, { ...e.pos });
      }
    });
  }

  /** A small capsule, dropped here, for a while. */
  private dropHealth(at: Vec3): void {
    this.pickups.push({ pos: { ...at }, vel: { x: 0, y: 3, z: 0 }, big: false, kind: 'health', fixed: false, life: 14, grounded: false });
  }

  /** Deletes a cull group from the world now. 'broken': shot down (a barricade). */
  cullGroup(group: string, how: 'culled' | 'broken' | 'hidden' | 'lifted' | 'cut' = 'culled', at?: Vec3): void {
    if (this.culled.has(group)) return;
    this.cullPending.delete(group);
    this.culled.add(group);
    const boxes = this.level.blocks.filter((b) => b.group === group);
    if (how === 'broken' && this.unfold && group === this.unfold.spec.prop.brace) {
      fellProp(this.unfold);
      this.emit({ type: 'unfold', what: 'timber', at: { ...boxes[0].max } });
    }
    // Whatever stood on it goes with it
    const over = (q: Vec3) => boxes.some((b) => q.x > b.min.x && q.x < b.max.x && q.z > b.min.z && q.z < b.max.z);
    for (const e of this.enemies) if (e.alive && over(e.pos)) e.alive = false;
    this.pickups = this.pickups.filter((k) => !over(k.pos));
    if (how === 'broken') {
      // SCALE's town: a tall thin thing falls over, away from you (and
      // lands on whatever's that way); a fuel tank goes up
      const m = this.level.minis?.find((k) => k.group === group);
      let fall: { x: number; z: number } | undefined;
      if (m && miniFall(m.kind) === 'topple') {
        const dx = m.pos.x - this.player.pos.x, dz = m.pos.z - this.player.pos.z, l = Math.hypot(dx, dz);
        fall = l > 0.01 ? { x: dx / l, z: dz / l } : { x: 0, z: -1 };
        this.falling.push({ spec: m, dir: fall, t: toppleTime(m.h) });
      }
      if (m?.kind === 'fuel') this.fuelling.push({ at: { x: m.pos.x, y: m.pos.y + m.h * 0.5, z: m.pos.z }, t: FUEL.delay });
      this.emit({ type: 'broken', group, at: at ?? { ...boxes[0].min }, boxes, ...(fall ? { fall } : {}) });
      // A vending machine: what's in it
      if (group.startsWith('vend') && boxes[0]) this.dropHealth({ x: (boxes[0].min.x + boxes[0].max.x) / 2, y: boxes[0].min.y + 1, z: (boxes[0].min.z + boxes[0].max.z) / 2 });
    }
    else if (how === 'hidden') this.emit({ type: 'hidden', group });
    else if (how === 'lifted') this.emit({ type: 'lifted', group });
    else if (how === 'cut') this.emit({ type: 'cut', group, boxes });
    else this.emit({ type: 'culled', group, boxes });
    this.updateSolids();
  }

  /** Damage to a barricade at this point (a shot or a cut that hit it). */
  private chipBarricade(at: Vec3, damage: number): boolean {
    const e = 0.08;
    const b = this.level.blocks.find(
      (k) => k.breakable && k.group && !this.culled.has(k.group) &&
        at.x > k.min.x - e && at.x < k.max.x + e && at.y > k.min.y - e && at.y < k.max.y + e && at.z > k.min.z - e && at.z < k.max.z + e,
    );
    if (!b) return false;
    const g = b.group!;
    const left = (this.barricades.get(g) ?? b.breakable!) - damage;
    this.barricades.set(g, left);
    if (left <= 0) this.cullGroup(g, 'broken', at);
    else this.emit({ type: 'chipped', at });
    return true;
  }

  /** Everything breakable within `radius` of a point takes `damage` (once a group): a blast's worth. */
  private chipAround(at: Vec3, radius: number, damage: number): void {
    const groups = new Map<string, Block>();
    for (const k of this.level.blocks) {
      if (!k.breakable || !k.group || this.culled.has(k.group) || groups.has(k.group)) continue;
      // (how far the point is from the box)
      const dx = Math.max(k.min.x - at.x, 0, at.x - k.max.x), dy = Math.max(k.min.y - at.y, 0, at.y - k.max.y), dz = Math.max(k.min.z - at.z, 0, at.z - k.max.z);
      if (Math.hypot(dx, dy, dz) < radius) groups.set(k.group, k);
    }
    for (const [g, k] of groups) {
      const left = (this.barricades.get(g) ?? k.breakable!) - damage;
      this.barricades.set(g, left);
      const c = { x: (k.min.x + k.max.x) / 2, y: k.max.y, z: (k.min.z + k.max.z) / 2 };
      if (left <= 0) this.cullGroup(g, 'broken', c);
      else this.emit({ type: 'chipped', at: c });
    }
  }

  /** CULL's rules each step: watched ground comes and goes with his gaze; pending groups go when unwatched. */
  private updateCulling(dt: number): void {
    const eye = this.eye();
    const look = lookDir(this.player.yaw, this.player.pitch);
    const box = bodyBox(this.player.pos, bodyOf(this.player));
    let changed = false;
    for (const [b, w] of this.watch) {
      const inside = box.min.x < b.max.x && box.max.x > b.min.x && box.min.y < b.max.y && box.max.y > b.min.y && box.min.z < b.max.z && box.max.z > b.min.z;
      if (stepWatch(w, seesBox(eye, look, b), dt, inside)) changed = true;
    }
    if (changed) this.updateSolids();
    for (const g of this.cullPending) {
      const blocks = this.level.blocks.filter((b) => b.group === g);
      if (!blocks.some((b) => seesBox(eye, look, b))) this.cullGroup(g);
    }
  }

  /** The sheets there are, by name: the stage's, and CLIP's own two. */
  sheetsNow(): Map<string, Sheet> {
    const all = [...this.sheets, ...(this.boss?.clip?.sheets ?? [])];
    return new Map(all.map((s) => [s.spec.id, s]));
  }

  /** The sheets sweep, or creep back; what they cut goes with them. */
  private updateSheets(dt: number): void {
    const p = this.player.pos;
    let moved = !!this.boss?.clip && this.boss.mode !== 'dormant';
    for (const s of this.sheets) {
      const near = Math.abs((s.spec.area.min.z + s.spec.area.max.z) / 2 - p.z) < 110;
      if (!near) continue;
      if (stepSheet(s, dt, this.time, p)) moved = true;
      if (!s.spec.push) continue;
      if (s.at === s.spec.to && !s.ends) { s.ends = 1; this.emit({ type: 'sheet', what: 'end', at: { ...s.handle } }); }
      else if (Math.abs(s.at - s.spec.to) > 2) s.ends = 0;
    }
    if (moved) this.updateSolids();
  }

  /** What CLIP did this step. */
  private clipDoes(b: Boss, o: ClipOut): void {
    for (const e of o.events) {
      this.emit({ type: 'clip', what: e.what, at: e.at });
      if (e.what === 'breach' && b.mode === 'dying') {
        // (its last cage: that's the end of it)
        this.enemyShots = [];
        this.emit({ type: 'bossDefeated', at: bossCentre(b), name: bossDef(b).name, boss: b.kind });
      }
      if (e.what === 'flicker') this.emit({ type: 'clipFlicker', at: e.at, out: b.mode === 'phase' });
    }
    for (const at of o.pops) this.emit({ type: 'clip', what: 'pop', at });
    for (const h of o.hurt) this.hurt(h.damage, h.from);
    if (o.gift) {
      this.tools.add('clipDash');
      this.pickups.push(placedPickup({ x: b.clip!.centre.x, y: b.clip!.floorY + 0.5, z: b.clip!.centre.z }, true));
    }
    for (const i of o.paste) this.restoreGroup(`${LAST}${i}`);
    if (o.run && this.collapse) {
      // The edge comes on again, over the island and out after it
      const c = this.collapse, z = b.clip!.centre.z;
      c.on = true;
      c.spec = { ...c.spec, end: z + LAST_EDGE, speed: CLIP.run.edge };
      c.z = z + CLIP.half + CLIP.run.lead;
      c.wait = CLIP.run.wait;
      // Something to pick up on the way: on the first scrap it pastes
      const s = SCRAPS[0];
      this.pickups.push(placedPickup({ x: b.clip!.centre.x + s.x, y: b.clip!.floorY + 0.5, z: z + (s.z0 + s.z1) / 2 }, true));
      this.emit({ type: 'collapseStart' });
    }
  }

  /** Off CLIP's island, or its last run, or caught by the edge on it: back on, where it's still there (the fight goes on). */
  private backOnIsland(b: Boss): void {
    const p = this.player;
    p.pos = clipReturn(b);
    p.vel = v3();
    p.stun = 0;
    this.line = null;
    this.invuln = Math.max(this.invuln, INVULN_TIME);
    if (b.clip!.act === 4) {
      p.yaw = 0;
      if (this.collapse?.on) { this.collapse.z = Math.max(this.collapse.z, p.pos.z + 12); this.collapse.wait = CLIP.run.grace; }
    }
    this.updateSolids();
  }

  /** What's waiting for its bit of street to come up isn't about yet; and on the page, everything's on the line. */
  private foldEnemies(): void {
    const u = this.unfold;
    if (!u) return;
    const wait = (e: Enemy) => { const q = sectionAt(u, e.pos.z); return !!q && !u.up.has(q.id); };
    this.folded = this.enemies.filter(wait);
    this.enemies = this.enemies.filter((e) => !wait(e));
  }

  /** The Prologue, unfolding. */
  private updateUnfold(dt: number): void {
    const u = this.unfold;
    if (!u) return;
    const p = this.player, o = stepUnfold(u, dt, p);
    if (u.mode === 'flat') {
      p.vel.z = 0;
      for (const e of this.enemies) { e.pos.z = 0; e.vel.z = 0; }
      for (const s of this.shots) if (s.pos) { s.pos.z = 0; s.vel.z = 0; }
      for (const s of this.enemyShots) { s.pos.z = 0; s.vel.z = 0; }
    }
    for (const c of o.cues) {
      this.emit({ type: 'unfold', ...c });
      if (c.what === 'section') {
        const here = this.folded.filter((e) => sectionAt(u, e.pos.z)?.id === c.id);
        this.folded = this.folded.filter((e) => !here.includes(e));
        this.enemies.push(...here);
      }
      if (c.what === 'fold') { this.enemyShots = []; for (const e of this.enemies) e.alive = false; }
    }
    if (o.changed) this.updateSolids();
  }

  /** The world's edge comes on. Returns true if it caught you (and you've died of it). */
  private updateCollapse(dt: number): boolean {
    const c = this.collapse;
    if (!c) return false;
    if (!c.on && this.fired.has(c.spec.trigger)) {
      c.on = true;
      this.emit({ type: 'collapseStart' });
    }
    if (!c.on) return false;
    const before = c.z;
    const you = lookDir(this.player.yaw, this.player.pitch);
    stepCollapse(c, dt * this.rules.chase, this.player.pos.z, you.z > 0.35);
    if (c.z !== before) {
      this.updateSolids();
      // Whatever's past it is gone
      for (const e of this.enemies) if (e.alive && pastFront(c, e.pos.z)) e.alive = false;
      this.pickups = this.pickups.filter((k) => !pastFront(c, k.pos.z));
      this.enemyShots = this.enemyShots.filter((s) => !pastFront(c, s.pos.z));
      if (this.viewports?.ports.some((v) => v && pastFront(c, v.at.z - 0.3))) {
        this.emit({ type: 'sorter', what: 'gone', at: { ...this.player.pos } });
        this.viewports.ports = this.viewports.ports.map((v) => (v && pastFront(c, v.at.z - 0.3) ? null : v)) as ViewportState['ports'];
      }
    }
    if (!pastFront(c, this.player.pos.z) || this.dying > 0) return false;
    this.emit({ type: 'caught' });
    this.hurt(COLLAPSE.damage, null, true);
    this.line = null;
    if (this.boss?.clip?.act === 4 && this.dying === 0) this.backOnIsland(this.boss);
    else this.placeAtCheckpoint();
    return this.dying > 0;
  }

  /** Triggers he's walked into, notes he's touched, and what the use button would use. */
  private updateStory(input: SimInput): void {
    const p = this.player.pos;
    const inBox = (a: Box) => p.x > a.min.x && p.x < a.max.x && p.y > a.min.y && p.y < a.max.y && p.z > a.min.z && p.z < a.max.z;
    for (const t of this.level.triggers ?? []) {
      if (this.fired.has(t.id) || !t.areas.some(inBox)) continue;
      if (this.champ && this.champ.state !== 'done' && this.champ.spec.holds?.includes(t.id)) continue; // (it's got its mind on something else)
      this.fired.add(t.id);
      this.emit({ type: 'trigger', id: t.id });
      if (t.id.startsWith(CLIP_WALL) && this.culled.has(t.id)) {
        // CLIP comes through, and leaves a wall behind
        const boxes = this.level.blocks.filter((b) => b.group === t.id);
        const at = { x: 0, y: 0, z: 0 };
        for (const b of boxes) {
          at.x += (b.min.x + b.max.x) / 2 / boxes.length;
          at.y += b.min.y / boxes.length;
          at.z += (b.min.z + b.max.z) / 2 / boxes.length;
        }
        this.restoreGroup(t.id);
        this.emit({ type: 'clipWall', group: t.id, at });
      }
    }
    const chest = this.chest();
    for (const n of this.level.notes ?? []) {
      if (this.notesTaken.has(n.id)) continue;
      if (Math.hypot(n.pos.x - chest.x, n.pos.y - chest.y, n.pos.z - chest.z) < 1.1) {
        this.notesTaken.add(n.id);
        this.emit({ type: 'note', id: n.id });
      }
    }
    // The use button: the nearest thing within reach that he's facing
    const fx = -Math.sin(this.player.yaw), fz = -Math.cos(this.player.yaw);
    let best: { id: string; d: number } | null = null;
    // Things to use, and characters to talk to
    for (const it of [...(this.level.interacts ?? []), ...(this.level.npcs ?? [])]) {
      if (this.away.has(it.id)) continue;
      const dx = it.pos.x - p.x, dz = it.pos.z - p.z;
      const d = Math.hypot(dx, dz);
      if (d > USE_REACH || (d > 0.4 && (dx * fx + dz * fz) / d < Math.cos(USE_ANGLE))) continue;
      if (!best || d < best.d) best = { id: it.id, d };
    }
    this.useTarget = best?.id ?? null;
    if (input.usePressed && this.useIllusion()) return;
    if (input.usePressed && this.cubes.length && this.useCube()) return;
    if (input.usePressed && this.useTarget) this.emit({ type: 'interact', id: this.useTarget });
  }

  /** The whole stage again from the start (after STAGE CLEAR, or from the pause menu). */
  restartStage(): void {
    this.fired.clear();
    if (this.arena) {
      resetHall(this.arena);
      for (const g of this.arena.walls) if (this.culled.has(g)) this.emit({ type: 'restored', group: g });
    }
    this.barricades.clear();
    this.culled.clear();
    this.cullPending.clear();
    for (const w of this.watch.values()) Object.assign(w, createWatch());
    this.dying = 0;
    this.winning = 0;
    for (const w of this.arsenal.owned) this.arsenal.energy[w] = MAX_ENERGY;
    this.checkpoint = { area: null, spawn: this.level.spawn, yaw: this.level.spawnYaw };
    this.hp = this.maxHp;
    this.healing = 0;
    this.invuln = 0;
    this.collapse = this.level.collapse ? createCollapse(this.level.collapse) : null;
    this.unfold = this.level.unfold ? createUnfold(this.level.unfold) : null;
    this.sweep = this.level.sweep ? createSweep(this.level.sweep) : null;
    this.glow = this.level.glow ? createGlow(this.level.glow) : null;
    this.looseAt.clear();
    this.startSprings();
    this.web = this.level.web ? createWeb(this.level.web) : null;
    this.startDeep();
    // (From the start again: the miniboss is there to beat again too)
    if (this.mini?.state === 'done') this.mini.state = 'waiting';
    if (this.champ) resetChamp(this.champ);
    this.scaleAct = 1;
    this.vantageAct = 1;
    this.startVantage();
    this.startProportion();
    this.startCosmos();
    this.resetActors();
    this.placeAtCheckpoint();
    this.emit({ type: 'respawned' });
    this.emit({ type: 'restarted' }); // after, so its banner wins
  }

  /**
   * Where aiming starts. First person: your eye. Third person: the point on the camera's line level
   * with Ultraguy's head, so the crosshair picks what's in front of him, never something between
   * him and the camera.
   */
  aimFrom(): Vec3 {
    const head = this.eye();
    const cam = this.viewOrigin;
    if (!this.thirdPerson || !cam) return head;
    const look = lookDir(this.player.yaw, this.player.pitch);
    const k = (head.x - cam.x) * look.x + (head.y - cam.y) * look.y + (head.z - cam.z) * look.z;
    return { x: cam.x + look.x * k, y: cam.y + look.y * k, z: cam.z + look.z * k };
  }

  /** The walker's railgun's mouth: along its spine, over the cockpit, a little right of middle. */
  railMuzzle(): Vec3 {
    const { yaw, pitch } = this.player;
    const look = lookDir(yaw, pitch), e = this.eye();
    return { x: e.x + Math.cos(yaw) * 0.32 + look.x * 2.3, y: e.y + 0.57 + look.y * 2.3, z: e.z - Math.sin(yaw) * 0.32 + look.z * 2.3 };
  }

  /** `side`: in the walker, which arm's cannon (1 right, -1 left). */
  muzzle(side = 1): Vec3 {
    const { yaw, pitch } = this.player;
    if (this.walker) {
      // The walker's rotary cannons, on its arms either side of the cockpit (src/render/walker.ts): their tips
      const look = lookDir(yaw, pitch);
      const e = this.eye();
      return { x: e.x + Math.cos(yaw) * 1.35 * side + look.x * 2, y: e.y - 0.9 + look.y * 2, z: e.z - Math.sin(yaw) * 1.35 * side + look.z * 2 };
    }
    if (this.thirdPerson) {
      // His arm cannon: from his right shoulder, reaching along the aim.
      const look = lookDir(yaw, pitch);
      const p = this.player.pos;
      const sh = { x: p.x + Math.cos(yaw) * THIRD_ARM.side, y: p.y + eyeHeight(this.player) - THIRD_ARM.below, z: p.z - Math.sin(yaw) * THIRD_ARM.side };
      return { x: sh.x + look.x * THIRD_ARM.reach, y: sh.y + look.y * THIRD_ARM.reach, z: sh.z + look.z * THIRD_ARM.reach };
    }
    const o = MUZZLE_OFFSET;
    // view space -> world: pitch about X, then yaw about Y (camera order YXZ)
    const cp = Math.cos(pitch), sp = Math.sin(pitch), cy = Math.cos(yaw), sy = Math.sin(yaw);
    const y1 = o.y * cp - o.z * sp;
    const z1 = o.y * sp + o.z * cp;
    const eye = this.eye();
    return { x: eye.x + o.x * cy + z1 * sy, y: eye.y + y1, z: eye.z - o.x * sy + z1 * cy };
  }

  /** The Ultra Blast's cooldown, 0..1 (1: ready). */
  get blastReady(): number {
    return 1 - this.blastWait / this.blastCooldown;
  }

  /** The Ultra Blast's cooldown (shorter with the Charge Coil). */
  get blastCooldown(): number {
    if (this.walker) return WALKER.reload; // the walker's cannon
    return BLAST.cooldown / (this.upgrades.has('chargeCoil') ? UPGRADE.chargeRate : 1);
  }

  /** The top of the water at this spot (or the spot's own height if it's dry). */
  waterSurfaceAt(at: Vec3): number {
    const w = this.water.find((b) => at.x > b.min.x && at.x < b.max.x && at.z > b.min.z && at.z < b.max.z);
    return w ? w.max.y : at.y;
  }

  /** Where you're aiming: straight along your view, or (with aim assist) at the target near the crosshair. */
  aim(): Vec3 {
    const look = lookDir(this.player.yaw, this.player.pitch);
    if (this.aimAssist <= 0) return look;
    return assistTarget(this.aimFrom(), look, this.aimAssist, this.solids, this.hittables()) ?? look;
  }

  /** Is a target near the crosshair? (Phones slow looking over one, so it's easier to stay on.) */
  onTarget(maxAngle: number): boolean {
    return assistTarget(this.aimFrom(), lookDir(this.player.yaw, this.player.pitch), maxAngle, this.solids, this.hittables()) !== null;
  }

  private fire(level: ChargeLevel = 0): void {
    if (this.arsenal.equipped === 'spark') return this.fireSpark();
    if (this.arsenal.equipped === 'bubble') return this.fireBubble();
    // The Ultra Blast doesn't wait for the bolts
    if (level === 0 && (this.fireCooldown > 0 || this.overheated || this.shots.length >= SHOT.maxOnScreen)) return;
    const from = this.aimFrom();
    const look = this.aim();
    // In overdrive: straight at what it's locked on to (and the shots home in on it)
    const lock = this.overdrive > 0 ? this.lock : null;
    const aimAt = (m: Vec3) => (lock ? toward(m, lock.pos) : aimFromMuzzle(from, look, m, this.solids, this.hittables()));
    // (The walker's shell: out of the railgun on its spine)
    let m = this.walker && level === 2 ? this.railMuzzle() : this.muzzle();
    // Hugging a wall? The muzzle may be inside it: fire from the head instead.
    if (this.solids.some((s) => m.x > s.min.x && m.x < s.max.x && m.y > s.min.y && m.y < s.max.y && m.z > s.min.z && m.z < s.max.z)) m = this.eye();
    const shot = createShot(m, aimAt(m), level);
    if (this.walker && level === 2) {
      // The walker's shell: a big ball of lightning, faster, that bursts where it lands
      const S = WALKER.shell, sp = S.speed / Math.hypot(shot.vel.x, shot.vel.y, shot.vel.z);
      shot.vel = { x: shot.vel.x * sp, y: shot.vel.y * sp, z: shot.vel.z * sp };
      shot.size = S.size;
      shot.burst = true;
    }
    this.shots.push(shot);
    if (this.overdrive > 0) this.overdriven(shot);
    if (this.walker && level === 0) {
      // Its left arm's cannon too, in step with the right (one bolt's heat for the pair)
      let l = this.muzzle(-1);
      if (this.solids.some((s) => l.x > s.min.x && l.x < s.max.x && l.y > s.min.y && l.y < s.max.y && l.z > s.min.z && l.z < s.max.z)) l = this.eye();
      const left = createShot(l, aimAt(l), level);
      if (this.overdrive > 0) this.overdriven(left);
      this.shots.push(left);
    }
    this.emit({ type: 'fire' });
    if (level > 0) {
      this.emit({ type: 'chargeShot', level });
      return;
    }
    this.fireCooldown = this.overdrive > 0 ? OVERDRIVE.cooldown : SHOT.cooldown;
    if (this.walker || this.overdrive > 0) return; // (the walker's guns never overheat, nor does it in overdrive)
    // Each bolt heats it; full, it overheats
    this.heat = Math.min(1, this.heat + HEAT.perBolt);
    this.sinceBolt = 0;
    if (this.heat >= 1) {
      this.overheated = true;
      this.emit({ type: 'overheat' });
    }
  }

  /** OVERDRIVE's meter fills (not while it's on). Full: 'ultraReady'. */
  chargeUltra(by: number): void {
    if (this.overdrive > 0 || this.ultra >= 1 || by <= 0) return;
    this.ultra = Math.min(1, this.ultra + by);
    if (this.ultra >= 1) this.emit({ type: 'ultraReady' });
  }

  /** What OVERDRIVE can lock on to: the machines, the boss, what's the boss's to shoot, the cores, the drop-ships. */
  private lockables(): Lockable[] {
    const out: Lockable[] = [];
    for (const e of this.enemies) if (e.alive && !e.under) out.push({ key: e, pos: e.pos, radius: e.radius, alive: true });
    const b = this.boss;
    if (b && tangible(b) ) out.push({ key: b, pos: bossCentre(b), radius: bossRadius(b), alive: true });
    for (const x of this.bossExtras()) if (x.alive) out.push({ key: x.key, pos: x.pos, radius: x.radius, alive: true });
    for (const c of this.cores) if (c.state === 'here') out.push({ key: c, pos: c.pos, radius: CORE.radius, alive: true });
    for (const d of this.dropships) if (shipUp(d)) out.push({ key: d, pos: d.pos, radius: DROPSHIP.radius, alive: true });
    return out;
  }

  /** Can it go into overdrive now? (Not between missions, not in a cutscene, not with the Viewport Gun.) */
  get canOverdrive(): boolean {
    return this.ultra >= 1 && this.overdrive <= 0 && !this.cinema && !this.viewports && this.dying <= 0;
  }

  /** Into overdrive (the button, with the meter full), and while it's on: the lock, and the clock. */
  private stepOverdrive(input: SimInput, dt: number): void {
    if (input.ultraPressed && this.canOverdrive) {
      this.ultra = 0;
      this.overdrive = OVERDRIVE.time;
      this.heat = 0;
      this.overheated = false;
      this.lock = null;
      if (!this.walker && this.arsenal.owned.includes('buster')) this.equip('buster');
      this.emit({ type: 'overdrive' });
    }
    if (this.overdrive <= 0) return;
    if (this.overdrive <= dt) {
      this.endOverdrive();
      return;
    }
    this.overdrive -= dt;
    const options = this.lockables();
    const eye = this.aimFrom();
    // Locked on: it stays on that one till it's gone (or it's been out of sight a while)
    if (this.lock) {
      const now = options.find((o) => o.key === this.lock!.key);
      if (now) {
        this.lock = now;
        this.lockLost = inSight(eye, now.pos, this.solids, now.radius) ? 0 : this.lockLost + dt;
        if (this.lockLost < OVERDRIVE.lostAfter && Math.hypot(now.pos.x - eye.x, now.pos.y - eye.y, now.pos.z - eye.z) <= OVERDRIVE.range * 1.2) return;
      }
      this.lock = null;
    }
    const next = pickLock(eye, lookDir(this.player.yaw, this.player.pitch), options, this.solids);
    if (next) {
      this.lock = next;
      this.lockLost = 0;
      this.emit({ type: 'locked', at: { ...next.pos } });
    }
  }

  /** Out of overdrive (its time's up, or you went down). */
  private endOverdrive(): void {
    if (this.overdrive <= 0 && !this.lock) return;
    this.overdrive = 0;
    this.lock = null;
    this.emit({ type: 'overdriveEnd' });
  }

  /** A shot fired in overdrive: it homes in, and it hits hard. */
  private overdriven(shot: Shot): void {
    shot.seek = true;
    shot.power = { other: OVERDRIVE.power, boss: OVERDRIVE.bossPower };
  }

  /** The blaster cools (a moment after the last bolt); overheated, it vents all the way down first. The Ultra Blast comes back. */
  private stepHeat(dt: number): void {
    this.sinceBolt += dt;
    if (this.overheated) {
      this.heat = Math.max(0, this.heat - HEAT.vent * dt);
      if (this.heat === 0) {
        this.overheated = false;
        this.emit({ type: 'vented' });
      }
    } else if (this.sinceBolt > HEAT.coolDelay) this.heat = Math.max(0, this.heat - HEAT.cool * dt);
    if (this.blastWait > 0) {
      this.blastWait = Math.max(0, this.blastWait - dt);
      if (this.blastWait === 0) this.emit({ type: 'blastReady' });
    }
  }

  /** Fire held: the blaster fires bolts automatically (other weapons, a press at a time). The Ultra Blast's own button. */
  private handleFire(input: SimInput, dt: number): void {
    if (this.viewports) {
      this.handleViewportGun(input, dt);
      return;
    }
    this.stepHeat(dt);
    this.stepOverdrive(input, dt);
    // (your hands are full: fire puts it down)
    if (this.heldToy || this.handful) {
      if (input.firePressed) this.useIllusion();
      return;
    }
    if (input.blastPressed) {
      if (this.blastWait > 0) this.emit({ type: 'blastWait' });
      else {
        const was = this.arsenal.equipped;
        this.arsenal.equipped = 'buster'; // (whatever's in hand: the blast is the Ultra Gun's)
        this.fire(2);
        this.arsenal.equipped = was;
        this.blastWait = this.blastCooldown;
      }
    }
    if (this.arsenal.equipped === 'buster' ? input.firePressed || input.fireHeld : input.firePressed) this.fire();
  }

  /** The Viewport Gun: fire for the green one, the blast button for the magenta one. */
  private handleViewportGun(input: SimInput, dt: number): void {
    const v = this.viewports!;
    v.cooldown = Math.max(0, v.cooldown - dt);
    const ids: PortId[] = [];
    if (input.firePressed) ids.push(0);
    if (input.blastPressed) ids.push(1);
    for (const id of ids) {
      if (v.cooldown > 0) break;
      v.cooldown = VIEWPORT.cooldown;
      const r = aimViewport(this.aimFrom(), lookDir(this.player.yaw, this.player.pitch), this.solids, v.ports[id === 0 ? 1 : 0]);
      if (r.ok) {
        setViewport(v, id, r.port);
        this.emit({ type: 'viewportPlaced', id, port: r.port });
      } else this.emit({ type: 'viewportFizzle', id, at: r.at });
    }
  }

  /** Focus: in the air, aiming with the Viewport Gun, the world slows (while it lasts). */
  private focused(input: SimInput, dt: number): number {
    if (!this.viewports) return dt;
    const f = this.focus, was = f.on;
    f.on = !!input.aimHeld && !this.player.grounded && !this.cinema && !this.finale && this.dying <= 0 && this.winning <= 0 && f.left > (was ? 0 : 0.25);
    if (f.on && !was) this.emit({ type: 'sorter', what: 'focus', at: { ...this.player.pos } });
    if (f.on) f.left = Math.max(0, f.left - dt);
    else if (this.player.grounded) f.left = Math.min(FOCUS.time, f.left + dt * FOCUS.back);
    return f.on ? dt * FOCUS.slow : dt;
  }

  /** The sorting light, wherever your viewports send it: what it burns, and the eyes it opens. */
  private stepSorter(dt: number): void {
    const spec = this.level.sorter;
    if (!spec) return;
    this.lights = spec.lights.map((l) => castLight(l.from, l.dir, this.solids, this.viewports, spec.eyes, { margin: LIGHT.margin }));
    spec.eyes.forEach((e, i) => {
      const on = this.lights.some((l) => l.eye === i), was = this.eyes[i] ?? 0;
      if (this.openGates.has(e.gate)) { this.eyes[i] = 1; return; }
      this.eyes[i] = Math.max(0, Math.min(1, was + (on ? dt / LIGHT.charge : -dt / LIGHT.fade)));
      if (this.eyes[i] < 1) return;
      this.openGates.add(e.gate);
      this.emit({ type: 'sorter', what: 'eye', at: { ...e.at } });
    });
    this.burnWait -= dt;
    const burn = this.burnWait <= 0;
    if (burn) this.burnWait = LIGHT.every;
    const p = this.player, box = bodyBox(p.pos, bodyOf(p));
    for (const l of this.lights) {
      const at = this.invuln <= 0 && this.dying <= 0 ? lightTouches(l, box) : null;
      if (at) {
        this.emit({ type: 'sorter', what: 'burnt', at });
        this.hurt(LIGHT.hurt, at);
      }
      if (burn) for (const e of this.enemies) {
        if (!e.alive || e.under) continue;
        const r = e.radius, hit = lightTouches(l, { min: { x: e.pos.x - r, y: e.pos.y - r, z: e.pos.z - r }, max: { x: e.pos.x + r, y: e.pos.y + r, z: e.pos.z + r } });
        if (hit) this.hitEnemy(e, LIGHT.burn, hit, undefined, false, 'bolt');
      }
    }
    for (const g of spec.guards) {
      if (this.openGates.has(g.gate)) continue;
      const a = g.area, inIt = (q: Vec3) => q.x > a.min.x && q.x < a.max.x && q.z > a.min.z && q.z < a.max.z;
      if (this.pieces.length || this.enemies.some((e) => (e.alive || e.waiting) && (inIt(e.spawn) || inIt(e.pos)))) continue;
      this.openGates.add(g.gate);
      this.emit({ type: 'sorter', what: 'guards', at: { ...p.pos } });
    }
  }

  /** A machine over a viewport in the floor (or knocked into one): through it goes, and down hard. */
  private dropThrough(e: Enemy, dt: number): void {
    const v = this.viewports;
    if (!v?.ports[0] || !v.ports[1] || !e.alive || !canDrop(e) || e.under) return;
    const t = throughViewport(v, e.pos, bodyFor(e), e.vel, dt, e.grounded, e.yaw);
    if (!t) return;
    e.pos = t.pos;
    e.vel = t.vel;
    e.grounded = false;
    e.air = 5;
    e.busy = 0;
    e.stagger = Math.max(e.stagger ?? 0, 0.3);
    if (!e.tossed) this.emit({ type: 'sorter', what: 'tossed', at: { ...e.pos } });
    e.tossed = true;
  }

  /** A machine's shot into a viewport comes out as yours, and turns for whatever machine's about ahead of it. */
  private sendBack(s: EnemyShot, dt: number): boolean {
    const t = this.viewports && !s.blast ? shotThrough(this.viewports, s.pos, s.vel, dt) : null;
    if (!t) return false;
    const l = Math.hypot(t.vel.x, t.vel.y, t.vel.z) || 1;
    let dir = { x: t.vel.x / l, y: t.vel.y / l, z: t.vel.z / l }, best = 0.25;
    for (const e of this.enemies) {
      if (!e.alive || e.under) continue;
      const dx = e.pos.x - t.at.x, dy = e.pos.y - t.at.y, dz = e.pos.z - t.at.z, d = Math.hypot(dx, dy, dz) || 1;
      const k = (dx * dir.x + dy * dir.y + dz * dir.z) / d - d * 0.004;
      if (d > 60 || k < best || !inSight(t.at, e.pos, this.solids, e.radius)) continue;
      best = k;
      dir = { x: dx / d, y: dy / d, z: dz / d };
    }
    const back = createShot(t.at, dir, 1);
    back.parried = true;
    back.power = { other: 2, boss: 1 };
    this.shots.push(back);
    this.emit({ type: 'sorter', what: 'returned', at: { ...t.at } });
    return true;
  }

  /** Both viewports gone (DEPTH flushes them). */
  clearViewports(): void {
    if (!this.viewports || (!this.viewports.ports[0] && !this.viewports.ports[1])) return;
    this.viewports.ports = [null, null];
    this.emit({ type: 'viewportsCleared' });
  }

  /** The cube you're carrying, if any. */
  get heldCube(): Cube | null {
    return this.cubes.find((c) => c.held) ?? null;
  }

  /** Where a carried cube goes: out in front of your eye (never down at the floor you're on: it'd drag). */
  private holdPoint(): Vec3 {
    const p = this.player;
    const look = lookDir(p.yaw, Math.max(-0.6, Math.min(0.5, p.pitch)));
    const e = this.eye();
    const y = e.y - 0.25 + look.y * CUBE.carry;
    return { x: e.x + look.x * CUBE.carry, y: Math.max(y, p.pos.y + CUBE.half + CUBE.lift), z: e.z + look.z * CUBE.carry };
  }

  /** Every gate there is: opened by plates, by an eye, or by a room's guards going. */
  private get gates(): Set<string> {
    const s = this.level.sorter;
    return new Set([...(this.level.plates ?? []).map((pl) => pl.gate), ...(s?.eyes ?? []).map((e) => e.gate), ...(s?.guards ?? []).map((g) => g.gate)]);
  }

  /** Is a gate open (its every plate down, or it's been opened for good)? */
  private gateOpen(gate: string): boolean {
    const plates = this.level.plates ?? [];
    if (this.openGates.has(gate)) return true;
    return plates.some((pl) => pl.gate === gate) && plates.every((pl, i) => pl.gate !== gate || this.plateDown[i]);
  }

  /** The use button with cubes about: put down the one you have, or pick up the one in front of you. */
  private useCube(): boolean {
    const held = this.heldCube;
    if (held) {
      held.held = false;
      this.emit({ type: 'cubeDrop', at: { ...held.pos } });
      return true;
    }
    const e = this.eye();
    const look = lookDir(this.player.yaw, this.player.pitch);
    let best: Cube | null = null, bd = Infinity;
    for (const c of this.cubes) {
      if (c.away > 0) continue;
      const dx = c.pos.x - e.x, dy = c.pos.y - e.y, dz = c.pos.z - e.z;
      const d = Math.hypot(dx, dy, dz);
      if (d > CUBE.reach + CUBE.half || (d > 0.5 && (dx * look.x + dy * look.y + dz * look.z) / d < 0.75)) continue;
      if (d < bd) {
        bd = d;
        best = c;
      }
    }
    if (!best) return false;
    best.held = true;
    this.emit({ type: 'cubeGrab', at: { ...best.pos } });
    return true;
  }

  /** You, into a viewport (after you've moved: pressed against one, landed on one, or standing on one). */
  private throughViewports(input: SimInput, ev: { landed: boolean; landSpeed: number }, dt: number): void {
    const p = this.player;
    // (Falling at one in the floor: drawn in to its middle)
    const into = p.grounded ? null : funnel(this.viewports!, p.pos, p.vel.y, dt);
    if (into) moveAndCollide(p.pos, bodyOf(p), { x: into.x, y: 0, z: into.z }, this.solids);
    const wish = wishDir(p.yaw, input.moveX, input.moveZ);
    const run = this.tuning.runSpeed;
    const vel = {
      x: Math.abs(p.vel.x) > 0.01 ? p.vel.x : wish.x * run,
      y: ev.landed ? -ev.landSpeed : p.vel.y,
      z: Math.abs(p.vel.z) > 0.01 ? p.vel.z : wish.z * run,
    };
    const t = throughViewport(this.viewports!, p.pos, bodyOf(p), vel, dt, p.grounded && !ev.landed, p.yaw);
    if (!t) return;
    p.pos = t.pos;
    p.vel = t.vel;
    if (t.face !== null) p.yaw = t.face;
    else p.yaw += t.turn;
    p.grounded = false;
    p.flung = true;
    p.slide = 0;
    p.dash = 0;
    p.airJumps = p.maxAirJumps;
    this.fallTop = p.pos.y;
    const held = this.heldCube;
    if (held) held.pos = { ...this.eye() };
    this.emit({ type: 'viewportThrough', from: t.from, at: { ...p.pos }, speed: Math.hypot(t.vel.x, t.vel.y, t.vel.z) });
  }

  /** DEPTH, hit (the last time, that's the end of it). */
  private depthStruck(b: Boss, at: Vec3): void {
    this.emit({ type: 'depthHit', at, left: b.hp });
    if (b.hp > 0) return;
    this.enemyShots = [];
    this.emit({ type: 'bossDefeated', at, name: bossDef(b).name, boss: b.kind });
  }

  /** DEPTH's light: from its eye to where it's looking, through your viewports if they're in the way of it. */
  private depthLight(b: Boss, dt: number): void {
    const k = b.depth!.beam!, L = DEPTH.beam, from = eyeAt(b), p = this.player;
    const to = { x: k.at.x - from.x, y: k.at.y + 0.9 - from.y, z: k.at.z - from.z }, l = Math.hypot(to.x, to.y, to.z) || 1;
    const way = { x: to.x / l, y: to.y / l, z: to.z / l };
    k.path = castLight(from, way, this.solids, this.viewports, [{ at: lensAt(b), radius: L.lens }], { bend: L.bend, margin: L.margin });
    if (!k.lit) return;
    const at = this.invuln <= 0 && this.dying <= 0 ? lightTouches(k.path, bodyBox(p.pos, bodyOf(p))) : null;
    if (at) {
      this.emit({ type: 'sorter', what: 'burnt', at });
      this.hurt(L.damage, at);
    }
    if (k.path.eye < 0 || !k.path.bent) return;
    k.feed += dt;
    if (k.feed < L.feed) return;
    const lens = lensAt(b);
    this.emit({ type: 'depthLight', what: 'fed', at: lens });
    depthHurt(b);
    this.depthStruck(b, lens);
  }

  /** The cubes (carried, falling, through viewports), and the plates they and you hold down. */
  private stepCubes(dt: number): void {
    const v = this.viewports ?? createViewports();
    for (const c of this.cubes) {
      if (c.away > 0) {
        c.away -= dt;
        if (c.away <= 0) {
          c.away = 0;
          c.pos = { ...c.home };
          c.vel = { x: 0, y: 0, z: 0 };
          c.grounded = false;
          this.emit({ type: 'cubeChute', at: { ...c.home } });
        }
        continue;
      }
      const others = this.cubes.filter((k) => k !== c && !k.held && k.away <= 0).map(cubeBox);
      const falling = -c.vel.y;
      const was = c.grounded;
      const t = stepCube(c, dt, others.length ? [...this.solids, ...others] : this.solids, v, c.held ? this.holdPoint() : null);
      if (t) this.emit({ type: 'cubeThrough', at: { ...c.pos } });
      // A scrub field won't let a cube through: back it goes where it came from
      if (this.level.fields && inField(cubeBox(c), this.level.fields)) {
        if (c.held) this.emit({ type: 'cubeDrop', at: { ...c.pos } });
        c.held = false;
        this.emit({ type: 'cubeScrubbed', at: { ...c.pos }, home: { ...c.home } });
        c.pos = { ...c.home };
        c.vel = { x: 0, y: 0, z: 0 };
        c.grounded = false;
        continue;
      }
      if (!was && c.grounded && falling > 4) this.emit({ type: 'cubeLand', at: { ...c.pos }, speed: falling });
      // Down on DEPTH's top: on its open hatch, it's a hit (and the cube's smashed); on its armour, it's thrown off
      const b = this.boss;
      if (!was && c.grounded && b?.depth) {
        const at = { ...c.pos, y: c.pos.y - CUBE.half };
        const r = depthImpact(b, at, falling);
        if (r === 'hit') {
          c.away = DEPTH.chute;
          c.pos = { ...c.home, y: c.home.y - 100 };
          this.depthStruck(b, at);
        } else if (r === 'shut' || r === 'slow') {
          const dx = c.pos.x - b.pos.x, dz = c.pos.z - b.pos.z, l = Math.hypot(dx, dz) || 1;
          if (r === 'shut') c.vel = { x: (dx / l) * 6, y: 5, z: (dz / l) * 6 };
          this.emit({ type: 'depthClang', at, slow: r === 'slow' });
        }
      }
      if (c.pos.y < this.level.killY && c.away <= 0) {
        this.emit({ type: 'cubeLost', at: { ...c.pos } });
        c.held = false;
        c.pos = { ...c.home };
        c.vel = { x: 0, y: 0, z: 0 };
      }
    }
    const plates = this.level.plates ?? [];
    const p = this.player;
    plates.forEach((pl, i) => {
      const down = (!pl.cubeOnly && p.grounded && onPlate(pl, p.pos)) || this.cubes.some((c) => !c.held && c.away <= 0 && onPlate(pl, { ...c.pos, y: c.pos.y - CUBE.half }));
      const at = { x: (pl.box.min.x + pl.box.max.x) / 2, y: pl.box.max.y, z: (pl.box.min.z + pl.box.max.z) / 2 };
      if (down && !this.plateDown[i]) {
        this.plateDown[i] = true;
        if (pl.latch) this.latched.add(i);
        this.emit({ type: 'plateDown', at, gate: pl.gate });
      } else if (!down && this.plateDown[i] && !pl.latch) {
        this.plateDown[i] = false;
        this.emit({ type: 'plateUp', at, gate: pl.gate });
      }
    });
    // The gates: open while all their plates are down (shut again only once the way's clear)
    for (const gate of this.gates) {
      const blocks = this.level.blocks.filter((b) => b.group === gate);
      const mid = blocks.length ? { x: (blocks[0].min.x + blocks[0].max.x) / 2, y: blocks[0].min.y, z: (blocks[0].min.z + blocks[0].max.z) / 2 } : { ...p.pos };
      const open = this.gateOpen(gate);
      if (open && !this.culled.has(gate)) {
        this.cullGroup(gate, 'hidden');
        this.emit({ type: 'gateOpen', gate, at: mid });
      } else if (!open && this.culled.has(gate)) {
        const inIt = blocks.some((g) => boxesOverlap(bodyBox(p.pos, bodyOf(p)), g) || this.cubes.some((c) => boxesOverlap(cubeBox(c), g)));
        if (inIt) continue;
        this.restoreGroup(gate);
        this.emit({ type: 'gateShut', gate, at: mid });
      }
    }
  }

  private fireBubble(): void {
    if (this.fireCooldown > 0 || this.bubbles.length >= BUBBLE.maxOnScreen) return;
    if (!spend(this.arsenal)) {
      this.emit({ type: 'noEnergy' });
      return;
    }
    const look = this.aim();
    const c = this.chest();
    this.bubbles.push(createBubble({ x: c.x + look.x * 0.6, y: c.y, z: c.z + look.z * 0.6 }, look));
    this.fireCooldown = 0.25;
    this.emit({ type: 'fire' });
  }

  /** Bubble Bombs bounce along, and burst on what they touch: everything close by gets splashed. */
  private updateBubbles(dt: number): void {
    const targets = this.hittables();
    for (let i = this.bubbles.length - 1; i >= 0; i--) {
      const b = this.bubbles[i];
      if (!stepBubble(b, dt, this.solids, targets, this.water)) continue;
      this.bubbles.splice(i, 1);
      this.emit({ type: 'bubbleBurst', at: { ...b.pos } });
      for (const k of splashed(b.pos, targets)) this.hitTarget(k, BUBBLE.damage, 'bubble', { ...b.pos });
    }
  }

  private fireSpark(): void {
    if (this.fireCooldown > 0) return;
    this.fireCooldown = 0.2;
    if (!this.ring) {
      if (!spend(this.arsenal)) {
        this.emit({ type: 'noEnergy' });
        return;
      }
      this.ring = createRing(this.chest());
      this.emit({ type: 'ringUp' });
      this.emit({ type: 'fire' });
    } else if (this.ring.mode === 'orbit') {
      const look = this.aim();
      const c = this.chest();
      throwRing(this.ring, { x: c.x + look.x * 0.5, y: c.y + look.y * 0.5, z: c.z + look.z * 0.5 }, look);
      this.emit({ type: 'ringThrown' });
      this.emit({ type: 'fire' });
    }
  }

  /** The Spark Ring: moves, zaps what it touches, eats enemy shots. */
  private updateRing(dt: number): void {
    const r = this.ring;
    if (!r) return;
    const end = stepRing(r, dt, this.chest(), this.solids);
    if (end) {
      this.ring = null;
      this.emit({ type: 'ringGone', at: { ...r.pos } });
      return;
    }
    for (const e of this.enemies) {
      if (e.alive && !e.under && ringTouches(r, e.pos, e.radius) && ringMayHit(r, e)) this.hitEnemy(e, RING.damage, { ...e.pos });
    }
    if (this.boss?.ray?.sun && ringTouches(r, this.boss.ray.sun.pos, RAY.last.radius)) this.batSun(true);
    const b = this.boss;
    if (b && tangible(b) && ringTouches(r, bossCentre(b), bossRadius(b)) && ringMayHit(r, b)) this.hitBoss(RING.damage, 'spark', bossCentre(b));
    for (let i = this.enemyShots.length - 1; i >= 0; i--) {
      const s = this.enemyShots[i];
      if (!ringTouches(r, s.pos, 0.2)) continue;
      this.enemyShots.splice(i, 1);
      this.emit({ type: 'blocked', at: { ...s.pos } });
    }
  }

  /** The Ray Line: at the anchor or machine nearest your aim. */
  /** What the Ray Line would grab if fired now: an anchor (by index), then a small machine after them; -1 for nothing. */
  /** Rivet fits an upgrade (at his bench: it works at once). */
  /** A tool Rivet's just fitted: it works from now on. */
  fitTool(id: ToolId): void {
    this.tools.add(id);
    if (id === 'aegisShell') this.shell = this.maxShell;
    this.retune();
  }

  /** A level up, at the bench: at once, and filled. */
  levelUp(id: TrackId): void {
    this.levels[id]++;
    this.hp = this.maxHp;
    if (this.tools.has('aegisShell')) this.shell = this.maxShell;
  }

  fit(id: UpgradeId): void {
    this.upgrades.add(id);
    this.retune();
  }

  private retune(): void {
    this.tuning = this.upgrades.has('springCoils') && this.tools.has('springBoots') ? { ...TUNING, airJumpSpeed: UPGRADE.airJumpSpeed } : TUNING;
    if (this.level.viewports || this.level.rails) this.tuning = { ...this.tuning, airKeep: true, soar: this.level.viewports ? 0.5 : 1 }; // (the Viewport Gun's flings, flying off rails)
    if (this.cosmos?.light) this.tuning = { ...this.tuning, gravity: this.tuning.gravity * COSMOS.pull, maxFall: this.tuning.maxFall * 0.6, airKeep: true };
    if (this.level.deep) this.tuning = { ...this.tuning, swim: true, airKeep: true };
    if (this.level.walker) {
      // Rivet's walker: heavy (slow to get going, slow to stop), a short hop, steps up kerbs
      const W = WALKER;
      this.tuning = { ...this.tuning, runSpeed: W.runSpeed, groundAccel: W.groundAccel, groundDecel: W.groundDecel, airAccel: W.airAccel, jumpSpeed: W.jumpSpeed, stepUp: W.stepUp, airJumps: 0, maxFall: W.dive.speed + 2 };
    }
  }

  /** How far the Ray Line reaches (further with the Long Line). */
  get lineRange(): number {
    return this.upgrades.has('longLine') ? UPGRADE.lineRange : LINE.range;
  }

  lineAim(): number {
    if (!this.tools.has('rayLine')) return -1;
    const anchors = this.level.anchors ?? [];
    const small = this.enemies.filter((e) => e.alive && !e.under);
    const points = [...anchors, ...small.map((e) => ({ x: e.pos.x, y: e.pos.y + 0.5, z: e.pos.z }))];
    const b = this.boss;
    points.push(b && meshLoose(b) ? meshCentre(b) : { x: 0, y: -1e4, z: 0 }); // MESH's loose end
    if (this.web) for (const k of looseThreads(this.web)) points.push(k.spec.thread); // a knit wall's
    const eye0 = this.eye(), look = lookDir(this.player.yaw, this.player.pitch);
    // A machine (or MESH's shard) right in your sights first; then a hook: locked (sticky), or the wide cone
    const i = lineTarget(eye0, look, points, this.solids, this.lineRange);
    if (i >= anchors.length) return i;
    const chest = this.chest().y;
    const above = this.level.swingAnchors ? (a: Vec3) => a.y > chest + LINE.swingAbove : undefined;
    const h = hookLock(eye0, look, anchors, this.solids, this.lineRange, this.hookHeld, above);
    this.hookHeld = h >= 0 ? anchors[h] : null;
    if (h >= 0 || !this.runRules) return h >= 0 ? h : i;
    // A grind run: the nearest hook out ahead of you, aimed at or not
    const eye = this.eye(), f = { x: -Math.sin(this.player.yaw), z: -Math.cos(this.player.yaw) };
    let best = -1, bestD = Infinity;
    anchors.forEach((a, k) => {
      const d = { x: a.x - eye.x, y: a.y - eye.y, z: a.z - eye.z };
      const l = Math.hypot(d.x, d.y, d.z), fl = Math.hypot(d.x, d.z) || 1;
      if (l > this.lineRange || (d.x * f.x + d.z * f.z) / fl < RUN.hookCone || l >= bestD || (above && !above(a)) || !clearLine(eye, a, this.solids)) return;
      best = k;
      bestD = l;
    });
    return best;
  }

  private fireLine(): void {
    if (!this.tools.has('rayLine') || this.line || this.lineCooldown > 0 || this.dying > 0) return;
    const eye = this.eye();
    const look = lookDir(this.player.yaw, this.player.pitch);
    const anchors = this.level.anchors ?? [];
    const small = this.enemies.filter((e) => e.alive && !e.under);
    const i = this.lineAim();
    if (i < 0 && this.lineBuffer === 0 && (this.level.anchors?.length ?? 0) > 0) {
      // Nothing locked yet: hold the press a moment (it fires the moment a hook locks)
      this.lineBuffer = LINE.buffer;
      return;
    }
    this.lineBuffer = 0;
    this.lineCooldown = LINE.cooldown;
    if (i < 0) {
      // Nothing to grab: it flicks out as far as it goes (or to the wall) and snaps back
      const r = this.lineRange;
      const far = { x: eye.x + look.x * r, y: eye.y + look.y * r, z: eye.z + look.z * r };
      const s = this.sight(eye, far);
      this.emit({ type: 'lineFired', from: eye, to: s.clear ? far : s.at, yank: false, miss: true });
      return;
    }
    if (i < anchors.length) {
      // The rail yard's anchors swing you: the rope's as long as you are from it now (reeling in to its length)
      const c = this.chest(), a = anchors[i];
      this.line = { to: { ...a }, t: 0, ...(this.level.swingAnchors ? { swing: { len: Math.hypot(a.x - c.x, a.y - c.y, a.z - c.z) } } : {}) };
      if (this.level.swingAnchors) {
        this.grind = null;
        this.player.airJumps = this.player.maxAirJumps;
        this.emit({ type: 'swingStart', at: { ...a } });
      }
      this.emit({ type: 'lineFired', from: eye, to: { ...anchors[i] }, yank: false });
      return;
    }
    // MESH's loose end: a good pull on it
    const b = this.boss, ends = i - anchors.length - small.length;
    if (ends === 0 && b) {
      const at = meshCentre(b);
      this.emit({ type: 'lineFired', from: eye, to: at, yank: true });
      this.hitBoss(99, 'buster', at);
      return;
    }
    // A knit wall's: all of it comes undone
    if (ends > 0) {
      const k = looseThreads(this.web!)[ends - 1];
      k.pulled = 0;
      this.emit({ type: 'lineFired', from: eye, to: { ...k.spec.thread }, yank: true });
      this.emit({ type: 'web', what: 'pulled', at: { ...k.spec.thread } });
      return;
    }
    // A machine: yanked to you
    const e = small[i - anchors.length];
    const from = { ...e.pos };
    const p = this.player.pos;
    const fl = Math.hypot(look.x, look.z) || 1;
    const f = { x: look.x / fl, y: 0, z: look.z / fl };
    const ground: Enemy['kind'][] = ['hopper', 'rammer', 'sentry', 'warden', 'splitter', 'burrower'];
    const y = ground.includes(e.kind) || KIN_WALKS(e.kind) ? p.y + (e.kind === 'warden' ? 0.8 : 0.6) : p.y + 1;
    // Out in front of you, but short of a wall if there's one closer
    let reach = LINE.yankTo;
    for (const b of this.solids) {
      const t = rayVsBox({ x: p.x, y, z: p.z }, f, b, reach);
      if (t !== null) reach = Math.max(LINE.yankMin, t - e.radius - 0.2);
    }
    e.pos = { x: p.x + f.x * reach, y, z: p.z + f.z * reach };
    e.spawn = { ...e.pos }; // a drone hovers about its spawn: it's here now
    e.vel = { x: 0, y: 0, z: 0 };
    e.dazed = LINE.yankDaze;
    this.emit({ type: 'lineFired', from: eye, to: from, yank: true });
    this.hitEnemy(e, LINE.yankDamage, e.pos);
  }

  /** Being pulled along the Ray Line: straight at the anchor, until you're there, stuck, or jump off. */
  private pullLine(input: SimInput, dt: number): ReturnType<typeof stepPlayer> {
    const p = this.player;
    const l = this.line!;
    l.t += dt;
    if (l.swing) return this.swingLine(input, dt);
    const chest = this.chest();
    const d = { x: l.to.x - chest.x, y: l.to.y - chest.y, z: l.to.z - chest.z };
    const len = Math.hypot(d.x, d.y, d.z) || 1;
    const dir = { x: d.x / len, y: d.y / len, z: d.z / len };
    const step = Math.min(LINE.speed * dt, len);
    const before = { ...p.pos };
    moveAndCollide(p.pos, bodyOf(p), { x: dir.x * step, y: dir.y * step, z: dir.z * step }, this.solids);
    const moved = Math.hypot(p.pos.x - before.x, p.pos.y - before.y, p.pos.z - before.z);
    p.grounded = false;
    p.vel = { x: dir.x * LINE.speed, y: dir.y * LINE.speed, z: dir.z * LINE.speed };
    if (len - step < LINE.arrive || l.t > LINE.maxTime || input.jumpPressed || moved < step * 0.2) {
      // Let go: a hop, and the double jump back
      this.line = null;
      p.vel = { x: dir.x * LINE.speed * 0.3, y: LINE.hop, z: dir.z * LINE.speed * 0.3 };
      p.airJumps = p.maxAirJumps;
      p.jumping = false;
      this.emit({ type: 'lineEnd' });
    }
    return { jumped: false, airJumped: false, landed: false, landSpeed: 0, slid: false, splash: null };
  }

  /** Swinging on the Ray Line: a pendulum from the anchor (the rope reels in to its length); push the swing
   *  with the stick; jump to let go (with a kick, and your double jump back), or land on something. */
  private swingLine(input: SimInput, dt: number): ReturnType<typeof stepPlayer> {
    const p = this.player, l = this.line!, sw = l.swing!;
    const none = { jumped: false, airJumped: false, landed: false, landSpeed: 0, slid: false, splash: null };
    const off = 1.2; // (the rope's on his chest)
    const let_go = (jumped: boolean) => {
      this.line = null;
      if (jumped) p.vel = { x: p.vel.x * SWING.boost, y: Math.max(p.vel.y * SWING.boost, 0) + SWING.kick, z: p.vel.z * SWING.boost };
      p.airJumps = p.maxAirJumps;
      p.jumping = false;
      p.flung = true; // (you keep the swing's speed through the air)
      this.lineCooldown = LINE.cooldown;
      this.emit({ type: 'lineEnd' });
    };
    if ((input.jumpPressed && l.t > 0.05) || (input.linePressed && l.t > 0.05) || l.t > SWING.maxTime) { // (not the press that fired it)
      let_go(input.jumpPressed);
      return { ...none, jumped: input.jumpPressed };
    }
    sw.len = Math.max(SWING.len, sw.len - SWING.reel * dt);
    // Gravity, and a push from the stick (along where you're looking)
    const f = { x: -Math.sin(p.yaw), z: -Math.cos(p.yaw) }, r = { x: Math.cos(p.yaw), z: -Math.sin(p.yaw) };
    p.vel = {
      x: p.vel.x + (f.x * input.moveZ + r.x * input.moveX) * SWING.push * dt,
      y: p.vel.y - this.tuning.gravity * dt,
      z: p.vel.z + (f.z * input.moveZ + r.z * input.moveX) * SWING.push * dt,
    };
    const before = { ...p.pos };
    const res = moveAndCollide(p.pos, bodyOf(p), { x: p.vel.x * dt, y: p.vel.y * dt, z: p.vel.z * dt }, this.solids);
    const landed = res.hitY && p.vel.y < 0;
    if (res.hitX) p.vel.x = 0;
    if (res.hitY) p.vel.y = 0;
    if (res.hitZ) p.vel.z = 0;
    // The rope: no further than its length from the anchor (the outward part of your speed goes)
    const c = { x: p.pos.x, y: p.pos.y + off, z: p.pos.z };
    const d = { x: c.x - l.to.x, y: c.y - l.to.y, z: c.z - l.to.z };
    const len = Math.hypot(d.x, d.y, d.z) || 1;
    if (len < sw.len) sw.len = Math.max(SWING.take, len); // (the slack taken up)
    if (len > sw.len) {
      const n = { x: d.x / len, y: d.y / len, z: d.z / len };
      const want = { x: l.to.x + n.x * sw.len, y: l.to.y + n.y * sw.len - off, z: l.to.z + n.z * sw.len };
      moveAndCollide(p.pos, bodyOf(p), { x: want.x - p.pos.x, y: want.y - p.pos.y, z: want.z - p.pos.z }, this.solids);
      const out = p.vel.x * n.x + p.vel.y * n.y + p.vel.z * n.z;
      if (out > 0) p.vel = { x: p.vel.x - n.x * out, y: p.vel.y - n.y * out, z: p.vel.z - n.z * out };
    }
    p.grounded = false;
    this.fallTop = p.pos.y;
    // Feet on something: you're down, let go
    if (landed || (l.t > 0.2 && Math.hypot(p.pos.x - before.x, p.pos.y - before.y, p.pos.z - before.z) < 1e-4)) let_go(false);
    return none;
  }

  /** What's on the line between two points: nothing, or the first solid (and the cover group, if it breaks). */
  sight(a: Vec3, b: Vec3): Sight {
    const d = { x: b.x - a.x, y: b.y - a.y, z: b.z - a.z };
    const len = Math.hypot(d.x, d.y, d.z);
    if (len < 1e-6) return { clear: true };
    const dir = { x: d.x / len, y: d.y / len, z: d.z / len };
    let best = Infinity;
    let hit: Box | null = null;
    for (const s of this.solids) {
      const t = rayVsBox(a, dir, s, len);
      if (t !== null && t < best && t < len - 0.05) {
        best = t;
        hit = s;
      }
    }
    if (!hit) return { clear: true };
    const at = { x: a.x + dir.x * best, y: a.y + dir.y * best, z: a.z + dir.z * best };
    const g = (hit as Block).group;
    return g?.startsWith(COVER) ? { clear: false, at, group: g } : { clear: false, at };
  }

  /** On RAY's roof (where the fight starts)? */
  /** In the boss's arena: up on RAY's roof, or wading in FOG's pond (its spawn is the water's surface). */
  private onRoof(b: { spawn: Vec3; arena: Vec3[]; fog: unknown }): boolean {
    const p = this.player.pos;
    if (p.y < b.spawn.y - (b.fog ? 3 : 0.5)) return false;
    return b.arena.some((q) => Math.abs(q.x - p.x) < 1.1 && Math.abs(q.z - p.z) < 1.1);
  }

  /** On EDGE's square, past the way in (a step in, so it can shut behind you). */
  private inSquare(b: Boss): boolean {
    const e = b.edge!;
    const p = this.player.pos;
    return p.x > e.min.x && p.x < e.max.x && p.z > e.min.z && p.z < e.max.z - 1.2 && Math.abs(p.y - e.floorY) < 2;
  }

  /** Off EDGE's islands: back on one of them, not his, and not one about to go live. */
  private backOnSquare(b: Boss): void {
    const e = b.edge!, p = this.player;
    const far = [0, 1, 2, 3].filter((i) => e.pylons[i].state !== 'armed' && !islandLive(e, i)).map((i) => islandMid(e, i)).sort((m, n) => Math.hypot(n.x - b.pos.x, n.z - b.pos.z) - Math.hypot(m.x - b.pos.x, m.z - b.pos.z));
    p.pos = { ...(far[0] ?? islandMid(e, 0)) };
    p.vel = v3();
    p.stun = 0;
    p.yaw = Math.atan2(p.pos.x - b.pos.x, p.pos.z - b.pos.z);
    p.pitch = 0;
    this.line = null;
    this.invuln = INVULN_TIME * 1.5;
  }

  /** The Aegis Shell refills, a bar at a time, once you've gone a while without a hit. */
  private updateShell(dt: number): void {
    if (!this.tools.has('aegisShell') || this.shell >= this.maxShell) return;
    this.shellWait = Math.max(0, this.shellWait - dt);
    if (this.shellWait > 0) return;
    this.shellTick -= dt;
    if (this.shellTick > 0) return;
    // (a bigger shell fills faster: full in the same time)
    this.shellTick = (1 / (this.upgrades.has('aegisCells') ? UPGRADE.shellRefill : SHELL.refill)) * (SHELL.max / this.maxShell);
    this.shell++;
    if (this.shell === this.maxShell) this.emit({ type: 'shellFull' });
  }

  /** Where a collector's going: the nearest core still lying there (or nowhere: it stays put). */
  private collectorTarget(e: Enemy): Vec3 {
    let best: Vec3 | null = null;
    let bd = Infinity;
    for (const c of this.cores) {
      if (c.state !== 'here') continue;
      const d = Math.hypot(c.pos.x - e.pos.x, c.pos.y - e.pos.y, c.pos.z - e.pos.z);
      if (d < bd) {
        bd = d;
        best = c.pos;
      }
    }
    return best ?? e.pos;
  }

  /** A shot (or a cut) at a shield core: it cracks, and after enough it's in pieces, no use to FACE. */
  private hitCore(c: Sim['cores'][number], damage: number, at: Vec3): boolean {
    if (c.state !== 'here') return false;
    c.hp -= Math.max(1, damage);
    c.flash = CORE.flash;
    if (c.hp > 0) {
      this.emit({ type: 'coreHit', at, left: c.hp });
      return false;
    }
    c.state = 'broken';
    this.emit({ type: 'coreBroken', at: { ...c.pos }, broken: this.coresBroken, total: this.cores.length, index: this.cores.indexOf(c) });
    // One less feeding FACE: its shell's two panels thinner (while it's still asleep: awake, it has what it has)
    const b = this.boss;
    if (b?.face && b.mode === 'dormant' && this.level.boss) b.face = createFace(this.level.boss, this.coresStanding + this.coresLost);
    return true;
  }

  /** Mission 3: the shield cores, shot to pieces or taken by FACE's collectors. */
  private updateCores(dt: number): void {
    if (!this.cores.length) return;
    for (const c of this.cores) c.flash = Math.max(0, c.flash - dt);
    const left = this.cores.some((c) => c.state === 'here');
    for (const e of this.enemies) {
      if (!e.alive || e.kind !== 'collector') continue;
      if (!left || (this.boss && this.boss.mode !== 'dormant')) {
        e.alive = false; // nothing left to take, or FACE is fighting: they go home
        continue;
      }
      const c = this.cores.find((k) => k.state === 'here' && Math.hypot(k.pos.x - e.pos.x, k.pos.y - e.pos.y, k.pos.z - e.pos.z) < COLLECTOR.reach);
      if (!c) continue;
      c.state = 'lost';
      e.alive = false;
      this.emit({ type: 'coreLost', at: { ...c.pos }, lost: this.coresLost });
      // FACE grows its shell from it
      const b = this.boss;
      if (b?.face && b.mode === 'dormant' && this.level.boss) b.face = createFace(this.level.boss, this.coresLost);
    }
    // More come while there are cores to take (and FACE hasn't woken: then it has what it has)
    if (!left || !this.level.spawners?.length || (this.boss && this.boss.mode !== 'dormant')) return;
    this.collectorTimer -= dt;
    if (this.collectorTimer > 0) return;
    this.collectorTimer = COLLECTORS.every;
    if (this.enemies.filter((e) => e.alive && e.kind === 'collector').length >= COLLECTORS.maxAlive) return;
    // From one of the spawners furthest from you, of those not too far off: they come from the deep, but
    // from this part of the reef (on a long reef, not from the far end of it)
    const p = this.player.pos;
    const away = (a: Vec3) => Math.hypot(a.x - p.x, a.z - p.z);
    const near = this.level.spawners.filter((a) => away(a) < COLLECTORS.within);
    const from = (near.length ? near : this.level.spawners).sort((a, b) => away(b) - away(a));
    const sp = from[Math.floor(this.rng() * 2) % from.length];
    const e = createEnemy({ kind: 'collector', pos: { ...sp } });
    e.spawned = true;
    e.warp = WARP_IN;
    this.enemies.push(e);
    this.emit({ type: 'spawned', at: { ...sp } });
  }

  /** The town's things with handles on, the express, SCALE's hammers in the street you're small in (src/game/proportion.ts). */
  stretches: Stretch[] = [];
  express: Express | null = null;
  hammers: Hammer[] = [];
  /** The rings each hammer sends out, in the street. */
  hammerRings: ScaleRing[] = [];
  private hammerWait = 0;
  private hammerNext = 0;
  /** The walker, on its way to another size (you wait); and how much of the handle that grows you back is left. */
  resizing: Resizing | null = null;
  private growLeft = SHRINK.hp;
  /** How far you've got with SCALE (a try starts at the act you went down in). */
  scaleAct: 1 | 2 | 3 = 1;

  /** How big the walker looks (1: its own size). */
  get sized(): number {
    return this.resizing ? resizeAt(this.resizing) : 1;
  }
  /** In the street, small. */
  get small(): boolean {
    const h = this.level.proportion?.shrink?.hammers, p = this.player.pos;
    return !!h && p.x > h.min.x - 40 && p.x < h.max.x + 40 && p.z > h.min.z - 40 && p.z < h.max.z + 40;
  }

  private startProportion(): void {
    const q = this.level.proportion;
    if (!q) return;
    this.stretches = q.stretches.map(createStretch);
    this.express = q.express ? createExpress(q.express) : null;
    this.quietProportion();
    this.updateSolids();
  }
  /** Going down, or back to the start: nothing half done. */
  private quietProportion(): void {
    this.hammers = (['x', 'y', 'z'] as const).map((a) => createHammer(a));
    this.hammerRings = [];
    this.hammerWait = SHRINK.first;
    this.hammerNext = 0;
    this.resizing = null;
    this.growLeft = SHRINK.hp;
  }

  /** The walker's made smaller (or bigger): you wait, it happens, and you're put down where that's how it looks. */
  private resize(what: Resizing['what'], land: Vec3, yaw: number): void {
    const p = this.player;
    this.resizing = { what, t: 0, time: SHRINK.time, to: what === 'shrunk' || what === 'small' ? 1 / RATIO : RATIO, land: { ...land }, yaw };
    p.vel = v3();
    p.dash = 0;
    p.stun = 0;
    if (this.walker) this.walker.diving = false;
    this.enemyShots = [];
    this.hammerRings = [];
    this.emit({ type: 'resize', what, done: false, at: { ...p.pos } });
  }
  /** Each step of that: true while it's going on. */
  private stepResize(dt: number): boolean {
    const r = this.resizing;
    if (!r) return false;
    r.t += dt;
    this.invuln = Math.max(this.invuln, 0.4);
    if (r.t < r.time) return true;
    const p = this.player, q = this.level.proportion!;
    this.resizing = null;
    p.pos = { ...r.land };
    p.vel = v3();
    p.yaw = r.yaw;
    p.grounded = false;
    this.fallTop = p.pos.y;
    this.shots = [];
    this.rockets = [];
    this.thrown = [];
    this.invuln = 1.6;
    const b = this.boss;
    if (b?.scale && (r.what === 'small' || r.what === 'giant')) {
      moveScale(b, r.what === 'small' ? 2 : 3, r.what === 'small' ? q.small! : q.giant!);
      this.scaleAct = r.what === 'small' ? 2 : 3;
    }
    if (r.what === 'shrunk') this.quietProportion();
    if (r.what === 'back') {
      // Up through the street, and out goes everything round your feet
      this.fired.add('grown');
      this.stompAt(1.5, 2);
    }
    this.emit({ type: 'resize', what: r.what, done: true, at: { ...p.pos } });
    return true;
  }

  /** You're in the way of something moving: out of it. `along`: which way it's going. */
  private shoved(s: Stretch, hurts: boolean): void {
    const p = this.player, body = bodyBox(p.pos, bodyOf(p));
    if (!boxesOverlap(body, s.box)) return;
    if (s.spec.axis === 'y') {
      // (Under your feet: up you go with it)
      p.pos.y = s.box.max.y + 0.001;
      p.vel.y = Math.max(p.vel.y, 0);
      p.grounded = true;
      return;
    }
    // Out to the side you're nearer (across the way it's going), and no further into anything else
    const a = s.spec.axis === 'x' ? 'z' : 'x';
    const lo = body.max[a] - s.box.min[a], hi = s.box.max[a] - body.min[a];
    p.pos[a] += lo < hi ? -lo - 0.01 : hi + 0.01;
    if (hurts) this.hurt(STRETCH.hurt, { x: (s.box.min.x + s.box.max.x) / 2, y: p.pos.y, z: (s.box.min.z + s.box.max.z) / 2 });
  }

  /** The town's handles, each step; the express; where SCALE gets hold of you, the street you're small in, and the way out of it. */
  private updateProportion(dt: number): void {
    const q = this.level.proportion;
    if (!q || this.resizing) return;
    const p = this.player, inside = (a: Box) => p.pos.x > a.min.x && p.pos.x < a.max.x && p.pos.y > a.min.y && p.pos.y < a.max.y && p.pos.z > a.min.z && p.pos.z < a.max.z;
    for (const s of this.stretches) {
      const topWas = s.box.max.y;
      const on = p.grounded && Math.abs(p.pos.y - topWas) < 0.08 && p.pos.x + 1 > s.box.min.x && p.pos.x - 1 < s.box.max.x && p.pos.z + 1 > s.box.min.z && p.pos.z - 1 < s.box.max.z;
      const near = Math.abs(p.pos.z - (s.box.min.z + s.box.max.z) / 2) < STRETCH.near && Math.abs(p.pos.x) < 100;
      const o = stepStretch(s, dt, !!s.spec.area && inside(s.spec.area), near);
      if (o.cue) this.emit({ type: 'stretch', what: o.cue === 'out' ? 'press' : o.cue, kind: s.spec.kind, axis: s.spec.axis, at: stretchHandle(s) });
      if (!o.moved) continue;
      if (on && s.spec.axis === 'y') p.pos.y = s.box.max.y + 0.001;
      const out = s.state === 'out' || s.state === 'held';
      this.shoved(s, out && s.spec.kind === 'press');
      // Machines in the way: flattened (by a ram or a press going out, by a gate coming up or going flat)
      for (const e of this.enemies) {
        if (!e.alive || s.caught.has(e) || s.spec.kind === 'lift') continue;
        const r = e.radius, k = s.box;
        if (e.pos.x + r < k.min.x || e.pos.x - r > k.max.x || e.pos.y + r < k.min.y || e.pos.y - r > k.max.y + (s.spec.kind === 'gate' ? 2 : 0) || e.pos.z + r < k.min.z || e.pos.z - r > k.max.z) continue;
        s.caught.add(e);
        this.hitEnemy(e, STRETCH.damage, { ...e.pos });
      }
    }
    const x = this.express, xs = q.express;
    if (x && xs) {
      if (!x.on && inside(xs.area)) {
        x.on = true;
        x.t = EXPRESS.gap - 1;
        for (const g of xs.hides) this.cullGroup(g, 'lifted');
      }
      const quiet = !this.midOver || Math.abs(p.pos.z - x.spec.z) > 60 || (!!this.boss && this.boss.mode !== 'dormant');
      if (!quiet) {
        const what = stepExpress(x, dt);
        if (what) this.emit({ type: 'express', what, at: { x: x.dir > 0 ? x.spec.x0 : x.spec.x1, y: x.spec.y + 2, z: x.spec.z } });
      }
      const k = expressBox(x);
      if (k) {
        if (!x.hit && boxesOverlap(bodyBox(p.pos, bodyOf(p)), k)) {
          x.hit = true;
          // Off the line, to the side you're nearer
          const side = p.pos.z >= x.spec.z ? 1 : -1;
          this.hurt(EXPRESS.damage, { x: p.pos.x, y: p.pos.y, z: p.pos.z - side });
          p.pos.z = x.spec.z + side * (EXPRESS.half + 1.2);
          this.emit({ type: 'express', what: 'hit', at: this.chest() });
        }
        for (const e of this.enemies) {
          if (!e.alive || x.caught.has(e) || e.pos.x + e.radius < k.min.x || e.pos.x - e.radius > k.max.x || e.pos.z + e.radius < k.min.z || e.pos.z - e.radius > k.max.z || e.pos.y - e.radius > k.max.y) continue;
          x.caught.add(e);
          this.hitEnemy(e, EXPRESS.machines, { ...e.pos });
        }
      }
    }
    const w = q.shrink;
    if (!w) return;
    if (!this.fired.has('shrunk') && inside(w.area)) {
      // SCALE has you: a fifth the size, in the very same place
      this.fired.add('shrunk');
      const cx = Math.max(-4, Math.min(4, p.pos.x - w.town.x)), cz = p.pos.z - w.town.z;
      p.pos.x = w.town.x + cx;
      this.resize('shrunk', { x: w.copy.x + cx * RATIO, y: w.copy.y + 0.05, z: w.copy.z + Math.min(0, cz) * RATIO }, p.yaw);
      return;
    }
    if (!this.small) return;
    // Small: its hammers, wherever you are
    const H = w.hammers, pad = HAMMER.half;
    const you = {
      x: Math.max(H.min.x + pad, Math.min(H.max.x - pad, p.pos.x + p.vel.x * HAMMER.lead)),
      y: H.min.y,
      z: Math.max(H.min.z + pad, Math.min(H.max.z - pad, p.pos.z + p.vel.z * HAMMER.lead)),
    };
    this.hammerWait -= dt;
    if (this.hammerWait <= 0) {
      const h = this.hammers[this.hammerNext++ % 3];
      if (h.phase === 'up') {
        aimHammer(h);
        this.emit({ type: 'hammer', what: 'aim', axis: h.axis, at: you });
      }
      this.hammerWait = SHRINK.every;
    }
    for (const h of this.hammers) if (stepHammer(h, dt, you) === 'land') {
      this.hammerLands(h);
      const R = SCALE.huge.ring;
      this.hammerRings.push({ centre: { ...h.at }, r: R.from - R.wait * R.speed, from: R.from, hit: false });
    }
    for (const r of this.hammerRings) {
      r.r += SCALE.huge.ring.speed * dt;
      if (scaleRingHits(r, p.pos)) {
        r.hit = true;
        this.hurt(SCALE.huge.ring.damage, r.centre);
      }
    }
    this.hammerRings = this.hammerRings.filter((r) => r.r < SCALE.huge.ring.max);
    // The way out
    if (Math.hypot(p.pos.x - w.handle.x, p.pos.z - w.handle.z) < SHRINK.touch) this.growBack();
  }

  /** One of SCALE's hammers is down: on you, on its own side's machines, on the town. */
  private hammerLands(h: Hammer): void {
    this.emit({ type: 'hammer', what: 'land', axis: h.axis, at: { ...h.at } });
    if (hammerCatches(h, this.player.pos)) this.hurt(HAMMER.damage, h.at);
    for (const e of this.enemies) if (e.alive && Math.hypot(e.pos.x - h.at.x, e.pos.z - h.at.z) < HAMMER.reach + e.radius) this.hitEnemy(e, STRETCH.damage, { ...e.pos });
    this.chipAround({ x: h.at.x, y: h.at.y + 1.5, z: h.at.z }, HAMMER.reach, 60);
  }

  /** The green handle at the end of the street: back up to your own size, right where you are. */
  private growBack(): void {
    const w = this.level.proportion!.shrink!, p = this.player.pos;
    if (this.resizing) return;
    const x = Math.max(-3.5, Math.min(3.5, (p.x - w.copy.x) / RATIO)), z = w.town.z + (p.z - w.copy.z) / RATIO;
    this.resize('back', { x: w.town.x + x, y: w.town.y + 0.05, z }, this.player.yaw);
  }

  /** CULL's drop-ships about (src/game/dropship.ts), and which of the level's have been sent (this life). */
  dropships: Dropship[] = [];
  private shipsSent = new Set<number>();

  /** The walker's beam: what it's picked up (being pulled in, `t` of WALKER.grab.pull, from `from`). */
  carried: { spec: MiniSpec; t: number; from: Vec3 } | null = null;
  /** ...and what it's thrown, in the air. */
  thrown: { spec: MiniSpec; pos: Vec3; vel: Vec3; spin: number }[] = [];

  /** SCALE's town: towers (and cranes) on their way over, and the time till each lands; fuel tanks about to go. */
  falling: { spec: MiniSpec; dir: { x: number; z: number }; t: number }[] = [];
  fuelling: { at: Vec3; t: number }[] = [];

  /** The town coming down: a toppled thing lands along its length, a fuel tank bursts (and one sets off the next). */
  private updateFalls(dt: number): void {
    for (const f of this.falling) {
      f.t -= dt;
      if (f.t > 0) continue;
      const m = f.spec, half = Math.max(m.w, m.d) / 2, len = half + m.h;
      const from = { x: m.pos.x, z: m.pos.z };
      let n = 0;
      // Down its length, a pace at a time: every building there comes down, every machine there takes it
      for (let k = half; k <= len; k += 1.2) {
        const q = { x: from.x + f.dir.x * k, y: m.pos.y + 0.5, z: from.z + f.dir.z * k };
        const before = this.culled.size;
        this.chipAround(q, half * 0.9, TOPPLE.damage);
        n += this.culled.size - before;
      }
      for (const e of this.enemies) {
        if (!e.alive) continue;
        // (its distance from the line it fell along, on the ground)
        const rx = e.pos.x - from.x, rz = e.pos.z - from.z, along = rx * f.dir.x + rz * f.dir.z;
        if (along < 0 || along > len + e.radius) continue;
        if (Math.abs(rx * f.dir.z - rz * f.dir.x) < half + e.radius && e.pos.y < m.pos.y + 4) this.hitEnemy(e, TOPPLE.enemyDamage, { ...e.pos });
      }
      const mid = len / 2;
      this.emit({ type: 'toppled', at: { x: from.x + f.dir.x * mid, y: m.pos.y, z: from.z + f.dir.z * mid }, dir: { ...f.dir }, len, n });
    }
    this.falling = this.falling.filter((f) => f.t > 0);
    const boom = this.fuelling.filter((b) => (b.t -= dt) <= 0);
    this.fuelling = this.fuelling.filter((b) => b.t > 0);
    for (const b of boom) {
      for (const e of this.enemies) {
        if (e.alive && Math.hypot(e.pos.x - b.at.x, e.pos.y - b.at.y, e.pos.z - b.at.z) < FUEL.radius + e.radius) this.hitEnemy(e, FUEL.enemyDamage, { ...e.pos });
      }
      this.chipAround(b.at, FUEL.radius, FUEL.damage);
      this.emit({ type: 'fuelBoom', at: { ...b.at } });
    }
  }

  /** Where the walker holds what it's carrying: up off its right shoulder, a little out in front (in sight). */
  carryPoint(): Vec3 {
    const p = this.player.pos, y = this.player.yaw;
    const fx = -Math.sin(y), fz = -Math.cos(y);
    return { x: p.x + fx * 1.2 - fz * 1.9, y: p.y + WALKER.eye + 2.1, z: p.z + fz * 1.2 + fx * 1.9 };
  }

  /** What the beam would pick up now: the car (or tree) nearest the crosshair, in reach. */
  grabTarget(): MiniSpec | null {
    if (!this.walker || this.carried || !this.level.minis) return null;
    const G = WALKER.grab;
    const e = this.aimFrom(), look = lookDir(this.player.yaw, this.player.pitch);
    let best: MiniSpec | null = null, bestA = G.cone;
    for (const m of this.level.minis) {
      if ((m.kind !== 'car' && m.kind !== 'tree') || m.h > 1.6 || !m.group || this.culled.has(m.group)) continue;
      const dx = m.pos.x - e.x, dy = m.pos.y + m.h / 2 - e.y, dz = m.pos.z - e.z;
      const d = Math.hypot(dx, dy, dz);
      if (d > G.reach || d < 1) continue;
      // (How far off the crosshair, with a little allowance for how small it is far off)
      const a = Math.acos(Math.min(1, (dx * look.x + dy * look.y + dz * look.z) / d)) - 0.6 / d;
      if (a < bestA) {
        bestA = a;
        best = m;
      }
    }
    return best;
  }

  /** What the use button does in the walker now: pick something up, throw it, or nothing. */
  get walkerUse(): 'grab' | 'throw' | null {
    if (!this.walker || this.cinema || this.dying > 0) return null;
    if (this.carried) return this.carried.t >= WALKER.grab.pull ? 'throw' : null;
    return this.grabTarget() ? 'grab' : null;
  }

  private updateBeam(input: SimInput, dt: number): void {
    const G = WALKER.grab;
    if (this.carried) this.carried.t = Math.min(G.pull, this.carried.t + dt);
    if (input.usePressed) {
      const use = this.walkerUse;
      if (use === 'grab') {
        const m = this.grabTarget()!;
        this.carried = { spec: m, t: 0, from: { x: m.pos.x, y: m.pos.y + m.h / 2, z: m.pos.z } };
        this.cullGroup(m.group!, 'lifted');
        this.emit({ type: 'grabbed', at: { ...this.carried.from }, kind: m.kind });
      } else if (use === 'throw') {
        const c = this.carried!;
        // At what's under the crosshair (from where it's held, not the eye), lofted to drop onto it
        const look = this.aim(), from = this.aimFrom(), at = this.carryPoint();
        const hit = castRay(from, look, 90, this.solids, this.hittables(), 0);
        const far = hit ? hit.t : 90;
        const to = { x: from.x + look.x * far, y: from.y + look.y * far, z: from.z + look.z * far };
        const dx = to.x - at.x, dy = to.y - at.y, dz = to.z - at.z, l = Math.hypot(dx, dy, dz) || 1;
        const time = l / G.speed;
        this.thrown.push({ spec: c.spec, pos: at, vel: { x: (dx / l) * G.speed, y: (dy / l) * G.speed + 0.5 * G.gravity * time, z: (dz / l) * G.speed }, spin: 0 });
        this.carried = null;
        this.emit({ type: 'thrown', at });
      }
    }
    for (let i = this.thrown.length - 1; i >= 0; i--) {
      const t = this.thrown[i];
      t.vel.y -= G.gravity * dt;
      t.spin += dt * 9;
      const step = Math.hypot(t.vel.x, t.vel.y, t.vel.z) * dt;
      const dir = { x: t.vel.x * dt / step, y: t.vel.y * dt / step, z: t.vel.z * dt / step };
      const targets = this.hittables();
      const hit = castRay(t.pos, dir, step, this.solids, targets, 0.6);
      const next = { x: t.pos.x + t.vel.x * dt, y: t.pos.y + t.vel.y * dt, z: t.pos.z + t.vel.z * dt };
      if (!hit && next.y > 0.2 && next.y > this.level.killY) {
        t.pos = next;
        continue;
      }
      this.thrown.splice(i, 1);
      const at = hit ? { x: t.pos.x + dir.x * hit.t, y: t.pos.y + dir.y * hit.t, z: t.pos.z + dir.z * hit.t } : { ...next, y: Math.max(next.y, 0.2) };
      if (hit && hit.index >= 0) this.hitTarget(hit.index, G.direct, 'buster', at, t.vel);
      this.smash(at, t.spec);
    }
  }

  /** A thrown car lands: everything round it takes it, and so does the town. */
  private smash(at: Vec3, spec: MiniSpec): void {
    const G = WALKER.grab;
    this.hittables().forEach((h, k) => {
      if (h.alive && Math.hypot(h.pos.x - at.x, h.pos.y - at.y, h.pos.z - at.z) < G.splash + h.radius) this.hitTarget(k, G.damage, 'buster', { ...h.pos });
    });
    this.chipAround(at, G.splash * 0.6, G.damage * 2);
    this.emit({ type: 'smashed', at: { ...at }, colour: spec.colour, kind: spec.kind });
  }

  /** CULL's drop-ships: sent as you walk in, flown, their waves beamed down, their guns. */
  private updateDropships(dt: number): void {
    const specs = this.level.dropships;
    if (!specs) return;
    const p = this.player.pos;
    specs.forEach((s, i) => {
      if (this.shipsSent.has(i) || this.cinema) return;
      const a = s.area;
      if (p.x > a.min.x && p.x < a.max.x && p.y > a.min.y && p.y < a.max.y && p.z > a.min.z && p.z < a.max.z) {
        this.shipsSent.add(i);
        const d = createDropship(s);
        this.dropships.push(d);
        this.emit({ type: 'dropshipIn', at: { ...d.pos }, n: this.shipsSent.size });
      }
    });
    for (const d of this.dropships) {
      const what = stepDropship(d, dt);
      if (what === 'drop') {
        const k = d.dropped - 1, kind = d.spec.kinds[k];
        const at = dropPoint(d, k);
        const flying = kind === 'drone' || kind === 'bomber';
        const e = createEnemy({ kind, size: this.level.grown?.[kind], pos: { x: at.x, y: at.y + (flying ? 8 : kind === 'warden' ? 1 : 0.6), z: at.z } });
        e.spawned = true;
        e.warp = WARP_IN;
        e.aware = true;
        this.enemies.push(e);
        this.emit({ type: 'shipDrop', from: { x: d.pos.x, y: d.pos.y - 1.5, z: d.pos.z }, at: { ...e.pos } });
      } else if (what === 'shoot') {
        const from = { x: d.pos.x, y: d.pos.y - 2, z: d.pos.z };
        const c = this.chest();
        const dx = c.x - from.x, dy = c.y - from.y, dz = c.z - from.z, l = Math.hypot(dx, dy, dz) || 1;
        const v = DROPSHIP.shotSpeed / l;
        this.enemyShots.push({ pos: from, vel: { x: dx * v, y: dy * v, z: dz * v }, life: 3, look: 'orb', damage: 1 });
        this.emit({ type: 'enemyFire', at: from });
      } else if (what === 'crash') {
        // Down on the town: what it lands on goes, and the machines under it
        const at = { ...d.pos };
        for (const e of this.enemies) {
          if (e.alive && Math.hypot(e.pos.x - at.x, e.pos.y - at.y, e.pos.z - at.z) < DROPSHIP.crash + e.radius) this.hitEnemy(e, DROPSHIP.crashDamage, { ...e.pos });
        }
        this.chipAround(at, DROPSHIP.crash * 0.7, 20);
        this.emit({ type: 'dropshipCrash', at });
      }
    }
    this.dropships = this.dropships.filter((d) => d.mode !== 'gone');
  }

  /** The shrunken town's small things, and the blocks they're made of (worked out once). */
  private crushable: Block[] | null = null;

  /** Rivet's walker through SCALE's town: anything lower than her knees that she walks into (or onto) goes. */
  private crush(): void {
    this.crushable ??= this.level.blocks.filter((b) => b.breakable && b.group?.startsWith('mini'));
    if (!this.crushable.length) return;
    const p = this.player, v = p.vel;
    const body = bodyBox(p.pos, bodyOf(p));
    // A little ahead of her, the way she's going (so she doesn't stop at each one first)
    const pad = 0.2, ax = v.x * 0.1, az = v.z * 0.1;
    const lo = { x: body.min.x - pad + Math.min(0, ax), y: body.min.y - 0.15, z: body.min.z - pad + Math.min(0, az) };
    const hi = { x: body.max.x + pad + Math.max(0, ax), y: body.max.y, z: body.max.z + pad + Math.max(0, az) };
    const gone = new Map<string, Block>();
    for (const b of this.crushable) {
      const g = b.group!;
      if (this.culled.has(g) || gone.has(g) || b.max.y > p.pos.y + WALKER.crush) continue;
      if (b.max.x > lo.x && b.min.x < hi.x && b.max.y > lo.y && b.min.y < hi.y && b.max.z > lo.z && b.min.z < hi.z) gone.set(g, b);
    }
    if (!gone.size) return;
    for (const [g, b] of gone) {
      // (Everything of that group: a church's steeple goes with its nave)
      if (this.level.blocks.some((k) => k.group === g && k.max.y > p.pos.y + WALKER.crush)) continue;
      this.cullGroup(g, 'broken', { x: (b.min.x + b.max.x) / 2, y: b.max.y, z: (b.min.z + b.max.z) / 2 });
    }
    this.emit({ type: 'crushed', at: { ...p.pos }, n: gone.size });
  }

  /**
   * Rivet's walker, before it moves: the dash (the slide button), the boosters (jump held in the air), and the
   * dive (the stomp button in the air). Returns the input with the slide taken out (it doesn't slide).
   */
  private walkerMoves(input: SimInput, dt: number): SimInput {
    const w = this.walker!;
    const p = this.player;
    if (!this.cinema && this.dying === 0) {
      if (input.slidePressed && !w.diving) {
        const wish = wishDir(p.yaw, input.moveX, input.moveZ);
        const l = Math.hypot(wish.x, wish.z);
        const dir = l > 0 ? { x: wish.x / l, z: wish.z / l } : { x: -Math.sin(p.yaw), z: -Math.cos(p.yaw) };
        const v = tryDash(w, dir);
        if (v) {
          w.air = Math.max(w.air, WALKER.boost.after); // (the boosters are lit: jump, and they're straight on)
          p.dash = WALKER.dash.time;
          p.dashVel = v;
          if (p.vel.y < 0) p.vel.y = 0;
          this.emit({ type: 'walkerDash', at: { ...p.pos } });
        }
      }
      if (input.linePressed && !p.grounded && !w.diving && p.dash === 0) {
        w.diving = true;
        p.vel.x *= 0.25;
        p.vel.z *= 0.25;
        this.emit({ type: 'walkerDive', at: { ...p.pos } });
      }
    }
    if (w.diving) p.vel.y = -WALKER.dive.speed;
    const was = w.boosting;
    if (stepBoost(w, p.vel, p.grounded, !!input.jumpHeld && !this.cinema, dt, this.walkerCeiling() - p.pos.y) && !was) this.emit({ type: 'walkerBoost', at: { ...p.pos } });
    // Skating: the same way it boosted, or wherever the stick says; faster than it runs
    const skated = w.skating, on = stepSkate(w, !!input.slideHeld && !this.cinema && this.dying === 0, dt);
    if (on !== skated) this.tuning = { ...this.tuning, runSpeed: on ? WALKER.skate.speed : WALKER.runSpeed };
    // (a quick boost runs on into it, or into a run: no dead stop at the end)
    if (p.dash > 0 && p.dash <= dt * 1.01) {
      const l = Math.hypot(p.dashVel.x, p.dashVel.z) || 1, v = (on ? WALKER.skate.speed : WALKER.runSpeed) / 0.35;
      p.dashVel = { x: (p.dashVel.x / l) * v, z: (p.dashVel.z / l) * v };
    }
    if (w.dashing > 0 || on) this.runDown();
    if (on && !input.moveX && !input.moveZ) return { ...input, moveZ: 1, slidePressed: false };
    return { ...input, slidePressed: false };
  }

  /** How high its boosters will take it from here: so far over the ground, and lower where there's an edge to see over. */
  private walkerCeiling(): number {
    const p = this.player.pos, B = WALKER.boost, q = this.level.proportion;
    if (q && Math.abs(p.x) > 200) return B.low;
    let g = -Infinity;
    for (const b of this.solids) if (p.x > b.min.x && p.x < b.max.x && p.z > b.min.z && p.z < b.max.z && b.max.y <= p.y + 0.5 && b.max.y > g) g = b.max.y;
    return (g === -Infinity ? p.y - B.ceiling : g) + B.ceiling;
  }

  /** What it's run down lately, and when. */
  private ranDown = new Map<Enemy, number>();
  /** Boosting or skating into machines: it's four metres of scrap going like a train. They get out of the way, in bits. */
  private runDown(): void {
    const p = this.player, R = WALKER.ram, me = bodyBox(p.pos, bodyOf(p));
    this.invuln = Math.max(this.invuln, this.walker!.dashing > 0 ? 0.06 : 0);
    for (const e of this.enemies) {
      if (!e.alive || e.under || (e.warp ?? 0) > 0 || this.time - (this.ranDown.get(e) ?? -9) < R.again) continue;
      const k = e.radius + R.reach;
      if (e.pos.x + k < me.min.x || e.pos.x - k > me.max.x || e.pos.y + k < me.min.y || e.pos.y - k > me.max.y || e.pos.z + k < me.min.z || e.pos.z - k > me.max.z) continue;
      this.ranDown.set(e, this.time);
      this.invuln = Math.max(this.invuln, 0.25);
      this.emit({ type: 'walkerRam', at: { ...e.pos } });
      this.hitEnemy(e, R.damage, { ...e.pos }, undefined, false, 'cut');
    }
  }

  /** Rivet's walker, after it's moved: its reloads, the stomp, the dive coming down on something, the rockets. */
  private updateWalker(input: SimInput, dt: number): void {
    const w = this.walker!;
    this.crush();
    stepWalker(w, dt);
    w.reload = this.blastWait; // (the cannon is the blast button)
    const p = this.player;
    if (w.diving) {
      if (p.grounded) {
        // Down: a stomp, a heavier one
        w.diving = false;
        this.stompAt(1.35, 2);
      } else this.diveContact();
    } else if (input.linePressed && !this.cinema && w.stomp === 0 && p.grounded) {
      w.stomp = WALKER.stomp.reload;
      this.stompAt(1, 1);
    }
    this.updateRockets(input, dt);
    this.updateBeam(input, dt);
    this.updateDropships(dt);
    this.updateFalls(dt);
    this.updateProportion(dt);
  }

  /** A ring of shock round its feet (`reach`: how much further than a stomp's; `power`: how much harder). */
  private stompAt(reach: number, power: number): void {
    const p = this.player;
    const S = WALKER.stomp;
    const radius = S.radius * reach;
    const at = { ...p.pos };
    this.emit({ type: 'stomp', at: { ...at }, radius, heavy: power > 1 });
    for (const e of this.enemies) {
      if (!e.alive || e.under) continue;
      if (Math.hypot(e.pos.x - at.x, e.pos.z - at.z) < radius + e.radius && Math.abs(e.pos.y - at.y) < S.reachUp) this.hitEnemy(e, S.damage * power, { ...e.pos });
    }
    const b = this.boss;
    if (b && tangible(b)) {
      const c = bossCentre(b), r = bossRadius(b);
      if (Math.hypot(c.x - at.x, c.z - at.z) < radius + r && c.y - r < at.y + S.reachUp) {
        this.hitBoss(S.boss * power, 'buster', { x: c.x, y: c.y - r * 0.8, z: c.z });
        // The heavier stomp (down out of a dive) knocks SCALE away too, if it's small
        if (b.scale && power > 1 && puntScale(b, at)) this.emit({ type: 'scalePunted', at: { ...c } });
      }
    }
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      this.chipBarricade({ x: at.x + Math.sin(a) * radius * 0.6, y: at.y + 1, z: at.z + Math.cos(a) * radius * 0.6 }, S.damage * power);
    }
  }

  /**
   * The walker's shell bursts: an electric explosion. Everything within reach takes it (machines, SCALE and
   * its handles, the town's buildings), and the nearest few things it hit get an arc of lightning each.
   */
  private shellBurst(at: Vec3): void {
    const S = WALKER.shell;
    const hits: { pos: Vec3; d: number }[] = [];
    this.hittables().forEach((h, k) => {
      if (!h.alive) return;
      const d = Math.hypot(h.pos.x - at.x, h.pos.y - at.y, h.pos.z - at.z);
      if (d >= S.burst + h.radius) return;
      hits.push({ pos: { ...h.pos }, d });
      this.hitTarget(k, S.damage, 'buster', { ...h.pos });
    });
    // The town: everything breakable it reaches (cars and houses go; an office block takes a dent)
    this.chipAround(at, S.burst * 0.6, S.damage * 2);
    hits.sort((a, b) => a.d - b.d);
    this.emit({ type: 'shellBurst', at: { ...at }, arcs: hits.slice(0, S.arcs).map((h) => h.pos) });
  }

  /**
   * Diving: come down on one of SCALE's handles and it takes the whole weight of you; on its cube while it's
   * small, the same; on its cube while it's big, you just bounce (up toward its top handle). Off it you bounce.
   */
  private diveContact(): void {
    const b = this.boss;
    if (!b?.scale || !tangible(b) || this.cinema || this.resizing) return;
    const p = this.player, w = this.walker!, D = WALKER.dive;
    const feet = p.pos;
    let hit = false;
    {
      for (const x of this.bossExtras()) {
        if (!x.alive || typeof x.key !== 'string' || !x.key.startsWith('handle-')) continue;
        const dx = x.pos.x - feet.x, dz = x.pos.z - feet.z, dy = x.pos.y - feet.y;
        if (Math.hypot(dx, dz) < x.radius + D.reach && dy > -x.radius - 0.6 && dy < 1.2) {
          x.hit(D.handle);
          hit = true;
          break;
        }
      }
    }
    if (!hit) {
      const c = bossCentre(b), r = bossRadius(b);
      if (Math.hypot(c.x - feet.x, c.z - feet.z) < r + D.reach * 0.5 && feet.y < c.y + r + 0.6 && feet.y > c.y - r * 0.5) {
        this.hitBoss(D.boss, 'buster', { x: feet.x, y: c.y + r, z: feet.z }); // (deflected while it's big)
        hit = true;
      }
    }
    if (!hit) return;
    // (on it small: it's knocked away, so it can't run straight back into you)
    if (puntScale(b, feet)) this.emit({ type: 'scalePunted', at: { ...bossCentre(b) } });
    w.diving = false;
    p.vel.y = D.bounce;
    p.jumping = false;
    this.invuln = Math.max(this.invuln, 0.5);
    w.air = WALKER.boost.after; // (the boosters straight back on, if jump's held)
    this.emit({ type: 'diveHit', at: { ...feet } });
  }

  /**
   * What a salvo would go after now: what's nearest the crosshair and in sight, up to so many of them (indices into
   * hittables()), nearest first. The rockets are dealt out among them.
   */
  private rocketLocks(): number[] {
    const eye = this.eye(), look = lookDir(this.player.yaw, this.player.pitch), R = WALKER.rockets;
    const near: { i: number; a: number; pos: Vec3 }[] = [];
    this.hittables().forEach((h, i) => {
      if (!h.alive || h.radius <= 0) return;
      const to = { x: h.pos.x - eye.x, y: h.pos.y - eye.y, z: h.pos.z - eye.z };
      const d = Math.hypot(to.x, to.y, to.z);
      if (d < 2 || d > 90) return;
      const a = Math.acos(Math.max(-1, Math.min(1, (to.x * look.x + to.y * look.y + to.z * look.z) / d)));
      if (a < R.lock) near.push({ i, a: a + d * 0.002, pos: h.pos });
    });
    near.sort((a, b) => a.a - b.a);
    const out: number[] = [];
    for (const n of near.slice(0, R.marks * 2)) {
      if (this.sight(eye, n.pos).clear !== false) out.push(n.i);
      if (out.length >= R.marks) break;
    }
    return out;
  }
  /** The marks to draw: what the next salvo's for (none while they're reloading, or outside the walker). */
  get rocketMarks(): Vec3[] {
    if (!this.walker || this.cinema || this.dying > 0 || this.walker.rockets > 0) return [];
    const h = this.hittables();
    return this.rocketLocks().map((i) => h[i].pos);
  }
  private salvoLocks: number[] = [];

  /** The shoulder rockets (the blade button): a salvo, one from each pod in turn, then they home in and burst. */
  private updateRockets(input: SimInput, dt: number): void {
    const w = this.walker!, R = WALKER.rockets;
    if (input.meleePressed && !this.cinema && this.dying === 0) {
      if (w.rockets === 0 && w.salvo === 0) {
        w.salvo = R.count;
        this.salvoLocks = this.rocketLocks();
        w.salvoGap = 0;
        w.rockets = R.reload;
      } else this.emit({ type: 'blastWait' });
    }
    if (w.salvo > 0) {
      w.salvoGap -= dt;
      if (w.salvoGap <= 0) {
        w.salvo--;
        w.salvoGap = R.gap;
        const p = this.player, e = this.eye(), look = lookDir(p.yaw, p.pitch);
        // (Out of the face of a missile pod, on its shoulder)
        const from = { x: e.x + Math.cos(p.yaw) * 1.02 * w.side + look.x * 0.6, y: e.y + 0.62, z: e.z - Math.sin(p.yaw) * 1.02 * w.side + look.z * 0.6 };
        const far = { x: e.x + look.x * 120, y: e.y + look.y * 120, z: e.z + look.z * 120 };
        const s = this.sight(e, far);
        // (unlocked: each one thrown a little off the aim point, so the salvo carpets it)
        const mark = s.clear ? far : s.at;
        const k = R.scatter * (w.salvo / R.count);
        const aim = { x: mark.x + (this.rng() - 0.5) * 2 * k, y: mark.y, z: mark.z + (this.rng() - 0.5) * 2 * k };
        this.rockets.push(launchRocket(from, look, w.side, p.yaw, this.salvoLocks.length ? this.salvoLocks[w.salvo % this.salvoLocks.length] : -1, aim));
        this.emit({ type: 'rocketLaunch', at: from, side: w.side });
        w.side = -w.side;
      }
    }
    if (!this.rockets.length) return;
    const targets = this.hittables();
    for (let i = this.rockets.length - 1; i >= 0; i--) {
      const r = this.rockets[i];
      const t = r.lock >= 0 ? targets[r.lock] : undefined;
      steerRocket(r, t?.alive ? t.pos : r.aim, dt);
      const hit = stepShot(r, dt, this.solids, targets);
      if (!hit) continue;
      this.rockets.splice(i, 1);
      const at = hit.point;
      this.emit({ type: 'rocketBlast', at: { ...at } });
      targets.forEach((h, k) => {
        if (h.alive && Math.hypot(h.pos.x - at.x, h.pos.y - at.y, h.pos.z - at.z) < R.splash + h.radius) this.hitTarget(k, R.damage, 'buster', { ...at });
      });
      this.chipBarricade(at, R.damage * 2);
    }
  }

  /** The Edge Blade: cuts, the lunge, and parries. */
  private updateBlade(input: SimInput, dt: number): void {
    if (!this.tools.has('edgeBlade')) return;
    const s = this.blade;
    const p = this.player;
    // Pressed mid-slide or mid-dash: a sword dash (the slide carries on a little longer for it)
    const dashing = p.slide > 0 || (p.dash > 0 && this.clipDash.t > 0);
    const swept = trySweep(s, dashing, !!input.meleePressed);
    if (swept) {
      if (p.slide > 0) p.slide = Math.max(p.slide, BLADE.sweepTime * 0.6);
      this.emit({ type: 'swordDash' });
    }
    const out = stepBlade(s, dt, !!input.meleePressed && !swept, !!input.meleeHeld);
    if (out.ready) this.emit({ type: 'bladeReady' });
    const eye = this.eye();
    const targets: { at: Vec3; hit: (dmg: number, blow?: Blow) => void; key: unknown; radius: number }[] = [];
    for (const e of this.enemies) if (e.alive && !e.under) targets.push({ at: e.pos, radius: e.radius, key: e, hit: (d, blow) => this.hitEnemy(e, d, { ...e.pos }, undefined, false, blow) });
    const b = this.boss;
    if (b && tangible(b)) {
      const c = bossCentre(b);
      // Where the blade meets him: the side of him facing you
      const dx = eye.x - c.x, dz = eye.z - c.z, l = Math.hypot(dx, dz) || 1;
      const at = { x: c.x + (dx / l) * bossRadius(b), y: c.y, z: c.z + (dz / l) * bossRadius(b) };
      targets.push({ at: c, radius: bossRadius(b), key: b, hit: (d) => this.hitBoss(d, 'buster', at) });
    }
    (this.range?.targets ?? []).forEach((t, i) => {
      if (t.up) targets.push({ at: t.pos, radius: RANGE.radius, key: t, hit: () => this.hitRangeTarget(i, true, t.pos) });
    });
    if (this.ball) targets.push({ at: this.ball.pos, radius: BALL.radius, key: this.ball, hit: () => this.punt(lookDir(p.yaw, p.pitch), BALL.blade) });
    for (const x of this.bossExtras()) if (x.alive) targets.push({ at: x.pos, radius: x.radius, key: x.key, hit: (d) => x.hit(d) });
    for (const c of this.cores) if (c.state === 'here') targets.push({ at: c.pos, radius: CORE.radius, key: c, hit: (d) => this.hitCore(c, d, c.pos) });
    if (out.swing !== null) {
      this.emit({ type: 'swing', combo: out.swing });
      if (out.swing === 2) this.waveIn = BLADE.waveDelay;
      const dmg = BLADE.damage[out.swing];
      // The second cut launches; the third, the overhead, spikes what's in the air
      const blow: Blow = out.swing === 1 ? 'launch' : out.swing === 2 ? 'spike' : 'cut';
      for (const t of targets) {
        if (!inCut(eye, p.yaw, t.at, BLADE.reach, t.radius)) continue;
        this.emit({ type: 'bladeHit', at: { ...t.at } });
        t.hit(dmg, blow);
      }
      // Barricades in reach
      const fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw);
      for (let k = 0.6; k <= BLADE.reach; k += 0.5) {
        if (this.chipBarricade({ x: eye.x + fx * k, y: p.pos.y + 1, z: eye.z + fz * k }, BLADE.breakDamage)) break;
      }
    }
    // The overhead's coming down: off goes its wave, from in front of him at chest height, straight ahead
    if (this.waveIn > 0) {
      this.waveIn -= dt;
      if (this.waveIn <= 0 && this.hp > 0) {
        const c = this.chest();
        const dir = { x: -Math.sin(p.yaw), z: -Math.cos(p.yaw) };
        const at = { x: c.x + dir.x * 0.7, y: p.pos.y + 1.0, z: c.z + dir.z * 0.7 };
        this.slashWaves.push({ pos: at, dir, yaw: p.yaw, t: 0, hit: new Set() });
        this.emit({ type: 'slashWave', at: { ...at }, yaw: p.yaw });
      }
    }
    for (let i = this.slashWaves.length - 1; i >= 0; i--) {
      const w = this.slashWaves[i];
      const from = { ...w.pos };
      w.t += dt;
      const to = { x: from.x + w.dir.x * BLADE.waveSpeed * dt, y: from.y, z: from.z + w.dir.z * BLADE.waveSpeed * dt };
      // A wall stops it (a barricade takes a chip as it does)
      const s = this.sight(from, to);
      w.pos = s.clear ? to : { x: s.at!.x - w.dir.x * 0.05, y: from.y, z: s.at!.z - w.dir.z * 0.05 };
      for (const t of targets) {
        if (w.hit.has(t.key) || !waveCuts(w, from, t.at, t.radius)) continue;
        w.hit.add(t.key);
        this.emit({ type: 'bladeHit', at: { ...t.at } });
        t.hit(BLADE.waveDamage, 'cut');
      }
      if (!s.clear || w.t >= BLADE.waveLife) {
        if (!s.clear) this.chipBarricade(s.at!, BLADE.breakDamage * 2);
        this.slashWaves.splice(i, 1);
        this.emit({ type: 'slashWaveEnd', at: { ...w.pos }, wall: !s.clear });
      }
    }
    if (out.lunge) {
      p.dash = BLADE.lungeTime;
      p.dashVel = { x: -Math.sin(p.yaw) * BLADE.lungeSpeed, z: -Math.cos(p.yaw) * BLADE.lungeSpeed };
      p.slide = 0;
      this.emit({ type: 'lunge' });
    }
    if (s.lunge > 0) {
      const c = this.chest();
      for (const t of targets) {
        if (s.lungeHit.has(t.key) || Math.hypot(t.at.x - c.x, t.at.y - c.y, t.at.z - c.z) > 1.3 + t.radius) continue;
        s.lungeHit.add(t.key);
        this.emit({ type: 'bladeHit', at: { ...t.at } });
        t.hit(BLADE.lungeDamage, 'lunge');
      }
    }
    // A sword dash cuts what you dash through, once each
    if (s.sweep > 0) {
      const c = this.chest();
      for (const t of targets) {
        if (s.sweepHit.has(t.key) || Math.hypot(t.at.x - c.x, t.at.y - c.y, t.at.z - c.z) > 1.5 + t.radius) continue;
        s.sweepHit.add(t.key);
        this.emit({ type: 'bladeHit', at: { ...t.at } });
        t.hit(BLADE.sweepDamage, 'cut');
      }
    }
    // RAY's last sun: in reach, facing it, mid-swing
    if (parrying(s)) this.batSun(false);
    // Parry: shots just in front of you, early in a swing, go back where they came from; in a sword
    // dash, shots from any side, a little further off
    if (parrying(s)) {
      const c = this.chest();
      const fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw);
      const all = s.sweep > 0;
      for (let i = this.enemyShots.length - 1; i >= 0; i--) {
        const sh = this.enemyShots[i];
        const dx = sh.pos.x - c.x, dy = sh.pos.y - c.y, dz = sh.pos.z - c.z;
        const d = Math.hypot(dx, dy, dz);
        if (d > (all ? BLADE.sweepReach : BLADE.parryReach)) continue;
        if (!all && d > 0.5 && (dx * fx + dz * fz) / Math.hypot(dx, dz) < Math.cos(BLADE.cone)) continue;
        this.enemyShots.splice(i, 1);
        // Back at whoever fired it (if it's still there), as hard as an Ultra Blast and then some
        const f = sh.from;
        const dir = f && f.alive && !f.under ? { x: f.pos.x - sh.pos.x, y: f.pos.y - sh.pos.y, z: f.pos.z - sh.pos.z } : { x: -sh.vel.x, y: -sh.vel.y, z: -sh.vel.z };
        // (RAY's suns go back in its eye)
        const eye = this.boss?.ray && tangible(this.boss) ? bossCentre(this.boss) : null;
        if (eye) Object.assign(dir, { x: eye.x - sh.pos.x, y: eye.y - sh.pos.y, z: eye.z - sh.pos.z });
        const back = createShot(sh.pos, dir, 2);
        back.power = { other: PARRY.power, boss: 1 };
        back.parried = true;
        this.shots.push(back);
        this.emit({ type: 'parried', at: { ...sh.pos }, back: !!f?.alive });
      }
    }
  }

  /** The stage's champion (src/game/champion.ts), if it has one. */
  private champState?: Champ | null;
  get champ(): Champ | null {
    if (this.champState === undefined) this.champState = this.level.champion ? createChamp(this.level.champion) : null;
    return this.champState;
  }
  /** Whatever stands between you and the boss: on now; done with (or there isn't one). */
  get midOn(): boolean {
    return this.mini?.state === 'on' || this.champ?.state === 'on' || this.champ?.state === 'dying';
  }
  get midOver(): boolean {
    return (!this.mini || this.mini.state === 'done') && (!this.champ || this.champ.state === 'done');
  }

  /** The champion: walk onto its ground and it starts; what it does to you; down, and it's done. */
  private stepChampion(dt: number): void {
    const c = this.champ, p = this.player;
    if (!c || c.state === 'done') return;
    if (c.state === 'waiting') {
      if (this.dying > 0 || this.cinema || !p.grounded || !onItsGround(c, p.pos)) return;
      c.state = 'on';
      // (its ground's its own: whatever of the stage's was about there clears off)
      const g = c.spec.ground;
      let gone = 0;
      for (const e of this.enemies) {
        if (!e.alive || Math.abs(e.pos.y - c.spec.at.y) > 14 || e.pos.x < g.x0 - 6 || e.pos.x > g.x1 + 6 || e.pos.z < g.z0 - 6 || e.pos.z > g.z1 + 6) continue;
        e.alive = false;
        gone++;
      }
      if (gone) this.emit({ type: 'arenaCleared', n: gone });
      this.enemyShots = [];
      this.updateSolids();
      this.emit({ type: 'champ', what: 'start', kind: c.spec.kind, at: { ...c.spec.at } });
      return;
    }
    const out = stepChamp(c, dt, { feet: p.pos, chest: this.chest(), grounded: p.grounded, tall: bodyOf(p).hi.y, safe: this.invuln > 0 || this.dying > 0, ghost: ghosted(this.clipDash), ports: this.viewports?.ports, rng: this.rng });
    if (out.changed) this.updateSolids();
    for (const q of out.cues) this.emit({ type: 'champ', what: q.what, kind: c.spec.kind, at: q.at });
    this.enemyShots.push(...out.shots);
    for (const h of out.hurts) this.hurt(h.damage, h.from);
    if (out.crush) this.crushRound(out.crush.at, out.crush.r);
    if (c.state === 'dying' && c.t >= CHAMP.dying) {
      c.state = 'done';
      this.updateSolids();
      this.hp = this.maxHp;
      this.emit({ type: 'champ', what: 'done', kind: c.spec.kind, at: { ...c.pos } });
      if (this.boltDrops) this.emit({ type: 'boltsGot', n: CHAMP.bolts, at: { x: p.pos.x, y: p.pos.y + 1.5, z: p.pos.z } });
      return;
    }
    if (c.state !== 'on') return;
    // Walked off and left it: it settles down again
    const g = c.spec.ground, off = Math.max(g.x0 - p.pos.x, p.pos.x - g.x1, g.z0 - p.pos.z, p.pos.z - g.z1, Math.abs(p.pos.y - c.spec.at.y) - 16);
    c.away = off > CHAMP.leave ? c.away + dt : 0;
    if (c.away < CHAMP.leaveFor) return;
    resetChamp(c);
    this.updateSolids();
    this.emit({ type: 'champ', what: 'left', kind: c.spec.kind, at: { ...c.spec.at } });
  }

  /** Something the size of a block of flats walks through the town's small things. */
  private crushRound(at: Vec3, r: number): void {
    const gone = new Map<string, Block>();
    for (const b of this.level.blocks) {
      if (!b.breakable || !b.group?.startsWith('mini') || this.culled.has(b.group) || gone.has(b.group)) continue;
      const dx = Math.max(b.min.x - at.x, 0, at.x - b.max.x), dz = Math.max(b.min.z - at.z, 0, at.z - b.max.z);
      if (Math.hypot(dx, dz) < r && b.max.y > at.y) gone.set(b.group, b);
    }
    for (const [g, b] of gone) this.cullGroup(g, 'broken', { x: (b.min.x + b.max.x) / 2, y: b.max.y, z: (b.min.z + b.max.z) / 2 });
  }

  /** The stage's miniboss, if it has one: waiting for you, on (its field up), done. */
  private miniState?: {
    spec: MinibossSpec; state: 'waiting' | 'on' | 'done'; wave: number; next: number; posts: Box[]; most: number;
    /** Its wall (if it has one): whose turn, where that turn's got to, how long left of it; its slab and lanes. */
    wall: { turn: number; phase: 'gap' | 'warn' | 'open' | 'close'; t: number; eyes: number; slab: Box; lanes: Box[] } | null;
  } | null;
  get mini() {
    if (this.miniState === undefined) {
      const spec = this.level.miniboss;
      this.miniState = spec ? { spec, state: 'waiting', wave: -1, next: 0, posts: fieldPosts(spec), most: 0, wall: spec.wall ? this.freshWall(spec) : null } : null;
    }
    return this.miniState;
  }

  private freshWall(spec: MinibossSpec): NonNullable<NonNullable<typeof this.miniState>['wall']> {
    return { turn: -1, phase: 'gap', t: 1.0, eyes: spec.wall!.eyes.length, slab: wallBox(spec), lanes: wallLanes(spec) };
  }

  /** The wall's eyes (in the order its spec gives them). */
  private wallEyes(): Enemy[] {
    return this.enemies.filter((e) => e.kind === 'eye');
  }

  /**
   * A wall machine, its turn: one eye at a time opens (its lane flickers), opens fully (its lane burns, it fires),
   * shuts, and a beat later the next still there opens. Every eye out makes the rest quicker; one goes and its
   * adds warp in. Its lane burns whatever's in it, floor to well over a jump.
   */
  private stepWall(dt: number): void {
    const m = this.mini!, w = m.wall!, s = m.spec;
    const eyes = this.wallEyes();
    const alive = eyes.filter((e) => e.alive);
    if (alive.length < w.eyes) {
      w.eyes = alive.length;
      if (s.adds?.length && alive.length > 0) {
        const places = wavePlaces(s, s.adds, this.player.pos, (x, z) => this.floorAt(x, z, s.at.y + 1.2));
        places.forEach((sp, i) => {
          const e = createEnemy(sp, this.rng() * 6 + i);
          e.spawned = true;
          e.warp = WARP_IN;
          e.aware = true;
          this.enemies.push(e);
        });
        this.emit({ type: 'spawned', at: { ...s.at } });
      }
    }
    if (!alive.length) return;
    const pace = 1 - WALL.faster * (eyes.length - alive.length);
    const eye = eyes[w.turn];
    if (w.phase !== 'gap' && w.phase !== 'close' && (!eye || !eye.alive)) {
      w.phase = 'gap';
      w.t = WALL.gap * pace;
    }
    w.t -= dt;
    if (w.t > 0) return;
    if (w.phase === 'gap') {
      // The next eye round that's still there
      let k = w.turn;
      for (let n = 0; n < eyes.length; n++) {
        k = (k + 1) % eyes.length;
        if (eyes[k].alive) break;
      }
      w.turn = k;
      w.phase = 'warn';
      w.t = WALL.warn * pace;
      eyes[k].state = 'aim';
      this.emit({ type: 'wallEye', what: 'open', at: { ...eyes[k].pos }, lane: k });
    } else if (w.phase === 'warn') {
      w.phase = 'open';
      w.t = WALL.open * pace * (alive.length === 1 ? WALL.last : 1);
      eye.state = 'sweep';
      this.emit({ type: 'wallEye', what: 'beam', at: { ...eye.pos }, lane: w.turn });
    } else if (w.phase === 'open') {
      w.phase = 'close';
      w.t = WALL.close;
      eye.state = 'idle';
      this.emit({ type: 'wallEye', what: 'shut', at: { ...eye.pos }, lane: w.turn });
    } else {
      w.phase = 'gap';
      w.t = WALL.gap * pace;
    }
  }

  /** The lane the wall's burning now (its index), or -1. */
  wallLane(): number {
    const w = this.mini?.wall;
    if (!w || this.mini!.state !== 'on' || w.phase !== 'open') return -1;
    return this.wallEyes()[w.turn]?.alive ? w.turn : -1;
  }

  /** The miniboss's bar: its name and wave, and what's left of the wave in there (null: not on). */
  miniBar(): { name: string; hp: number; max: number } | null {
    const c = this.champ;
    if (c && (c.state === 'on' || c.state === 'dying')) return { name: c.spec.name, hp: c.hp, max: c.max };
    const m = this.mini;
    if (!m || m.state !== 'on' || (m.wave < 0 && !m.wall)) return null;
    const s = m.spec;
    // A wall: its eyes' life (all of it, from the start)
    if (m.wall) {
      const eyes = this.wallEyes();
      const hp = eyes.reduce((t, e) => t + (e.alive ? Math.max(0, e.hp) : 0), 0);
      const left = eyes.filter((e) => e.alive).length;
      return { name: left === 0 ? s.name : `${s.name} · ${left === 1 ? 'LAST EYE' : `${left} EYES`}`, hp, max: eyes.length * EYE.hp };
    }
    let hp = 0;
    for (const e of this.enemies) {
      if ((e.alive || (e.warp ?? 0) > 0) && inMiniField(s, e.pos.x, e.pos.z, 0.5) && e.pos.y - s.at.y < 12 && e.pos.y - s.at.y > -4) hp += Math.max(0, e.hp);
    }
    m.most = Math.max(m.most, hp);
    return { name: `${s.name} · ${m.wave + 1 >= s.waves.length ? 'LAST WAVE' : `WAVE ${m.wave + 1} OF ${s.waves.length}`}`, hp, max: m.most };
  }

  /** The highest floor at (x, z) no higher than `top`, with room to stand on it (null: none). */
  private floorAt(x: number, z: number, top: number): number | null {
    let best: number | null = null;
    for (const b of this.solids) {
      if (x <= b.min.x || x >= b.max.x || z <= b.min.z || z >= b.max.z) continue;
      if (b.max.y <= top && (best === null || b.max.y > best)) best = b.max.y;
    }
    if (best === null) return null;
    const f = best;
    const blocked = this.solids.some((b) => x > b.min.x && x < b.max.x && z > b.min.z && z < b.max.z && b.min.y < f + 2 && b.max.y > f + 0.3);
    return blocked ? null : f;
  }

  /** The miniboss: walk onto its ground and it starts; its waves one after another; all down, it's done. */
  private stepMini(dt: number): void {
    const m = this.mini;
    if (!m || m.state === 'done') return;
    const s = m.spec;
    const p = this.player;
    if (m.state === 'waiting') {
      if (this.dying > 0 || this.cinema || !p.grounded || !inMiniGround(s, p.pos)) return;
      m.state = 'on';
      m.wave = -1;
      m.next = 0.8;
      p.pos = insideField(s, p.pos);
      this.updateSolids();
      this.emit({ type: 'miniStart', name: s.name, at: { ...s.at } });
      return;
    }
    // Everything inside the field has to be down (the stage's own machines in there too, and a splitter's pieces)
    if (m.wall) {
      this.stepWall(dt);
      // Its lane, burning: floor to well over a jump (a pillar's top's no way out)
      const lane = this.wallLane();
      if (lane >= 0 && !ghosted(this.clipDash) && boxesOverlap(bodyBox(p.pos, bodyOf(p)), m.wall.lanes[lane])) {
        const eye = this.wallEyes()[lane];
        this.hurt(WALL.laneDamage, { x: p.pos.x, y: p.pos.y, z: eye.pos.z });
      }
    }
    // (A wall: just its eyes and what it warped in; the stage's own, a burrower dug in somewhere, don't hold it up)
    const inside = this.enemies.some((e) => (e.alive || (e.warp ?? 0) > 0) && (!m.wall || e.kind === 'eye' || e.spawned) && inMiniField(s, e.pos.x, e.pos.z, 0.5) && e.pos.y - s.at.y < 12 && e.pos.y - s.at.y > -4);
    if (inside) {
      m.next = Math.max(m.next, MINI.gap);
      return;
    }
    m.next -= dt;
    if (m.next > 0) return;
    m.wave++;
    if (m.wave >= s.waves.length) {
      m.state = 'done';
      this.updateSolids();
      this.hp = this.maxHp;
      this.emit({ type: 'miniDone', name: s.name, at: { ...s.at } });
      if (m.wall) this.emit({ type: 'wallDown', at: { x: (m.wall.slab.min.x + m.wall.slab.max.x) / 2, y: s.at.y, z: (m.wall.slab.min.z + m.wall.slab.max.z) / 2 } });
      if (this.boltDrops) this.emit({ type: 'boltsGot', n: MINI.bolts, at: { x: p.pos.x, y: p.pos.y + 1.5, z: p.pos.z } });
      return;
    }
    const places = wavePlaces(s, s.waves[m.wave], p.pos, (x, z) => this.floorAt(x, z, s.at.y + 1.2));
    places.forEach((sp, i) => {
      const e = createEnemy(sp, this.rng() * 6 + i);
      e.spawned = true;
      e.warp = WARP_IN;
      e.aware = true;
      this.enemies.push(e);
    });
    m.next = MINI.gap;
    m.most = 0;
    this.emit({ type: 'miniWave', n: m.wave + 1, of: s.waves.length, at: { ...s.at } });
    this.emit({ type: 'spawned', at: { ...s.at } });
  }

  /** A heavy's beam and slams: what it started this step (for sounds), and whether they've caught you. */
  private heavyAttacks(e: Enemy, pbox: Box): void {
    if (e.did) this.emit({ type: 'heavy', what: e.did, at: e.did === 'slam' && e.rings?.length ? { ...e.rings[e.rings.length - 1] } : { ...e.pos } });
    if (!e.alive) return;
    const ghost = ghosted(this.clipDash);
    if (!ghost && heavyBeamHits(e, pbox)) {
      e.beamHit = true;
      this.hurt(HEAVY.beam.damage, heavyBeamFrom(e));
    }
    for (const r of e.rings ?? []) {
      if (!ghost && heavyRingHits(r, this.player.pos)) {
        r.hit = true;
        this.hurt(HEAVY.slam.damage, { x: r.x, y: r.y, z: r.z });
      }
    }
  }

  /** The boss is beaten: win its weapon, then STAGE CLEAR. */
  private victory(): void {
    const a = this.arsenal;
    const def = bossDef(this.boss!);
    const w = def.reward;
    if (w) {
      if (!a.owned.includes(w)) {
        a.owned.push(w);
        a.energy[w] = MAX_ENERGY;
      }
      this.emit({ type: 'weaponGot', id: w });
    }
    if (def.tool) {
      this.tools.add(def.tool);
      this.emit({ type: 'toolGot', id: def.tool });
    }
    this.emit({ type: 'stageClear' });
    this.winning = VICTORY_TIME;
    this.ring = null;
    this.player.vel = v3();
  }

  step(input: SimInput, dt: number): void {
    dt = this.focused(input, dt);
    this.time += dt;
    if (this.pieces.length) {
      this.enemies.push(...this.pieces);
      this.emit({ type: 'split', at: { ...this.pieces[0].pos } });
      this.pieces = [];
    }

    if (this.dying > 0) {
      this.dying -= dt;
      if (this.dying <= 0) {
        this.dying = 0;
        this.respawnAfterDeath();
      }
      return;
    }
    if (this.finished) return;
    if (this.winning > 0) {
      this.winning -= dt;
      if (this.winning <= 0) {
        this.winning = 0;
        if (this.restartAfterClear) this.restartStage();
        else {
          this.finished = true;
          this.emit({ type: 'stageDone' });
        }
      }
      return;
    }

    this.invuln = Math.max(0, this.invuln - dt);
    this.fireCooldown = Math.max(0, this.fireCooldown - dt);
    const p = this.player;
    // A cinematic: you stand and watch (nothing can hurt you while it talks)
    if (this.finale && (input.jumpPressed || input.firePressed) && this.boss!.t > SKIP_AFTER) this.boss!.t = Math.max(this.boss!.t, FINALE[this.boss!.kind]!.time); // (seen it)
    if (this.unfold?.mode === 'flat') input = flatInput(this.unfold, input);
    if (this.cinema || this.finale || this.resizing || this.unfold?.mode === 'fold') {
      input = { moveX: 0, moveZ: 0, jumpHeld: false, jumpPressed: false, firePressed: false, fireHeld: false, slidePressed: false };
      this.invuln = Math.max(this.invuln, 0.2);
    }
    if (this.stepResize(dt)) { if (this.resizing) this.player.vel = v3(); }
    if (this.walker) input = this.walkerMoves(input, dt); // (it doesn't slide: it dashes; and its boosters, its dive)
    this.stepArena(dt);
    this.stepMovers(dt);
    this.stepMini(dt);
    this.stepChampion(dt);
    const solids = this.solids;

    // Player (or the Ray Line pulling him)
    this.lineCooldown = Math.max(0, this.lineCooldown - dt);
    if (this.lineBuffer > 0 && !input.linePressed) {
      // A press waiting for a lock: fire once there's one (or when it runs out, the flick that misses)
      this.lineBuffer = Math.max(0, this.lineBuffer - dt);
      if (this.line) this.lineBuffer = 0;
      else if (this.lineAim() >= 0 || this.lineBuffer === 0) {
        this.lineBuffer = Math.max(this.lineBuffer, 1e-9);
        this.fireLine();
        this.lineBuffer = 0;
      }
    }
    if (input.linePressed) this.fireLine();
    const carried = !!this.carry?.chest || !!this.carry?.pad;
    const still = { jumped: false, airJumped: false, landed: false, landSpeed: 0, slid: false, splash: null, stroked: false, jetted: false };
    // The Clip Dash: slide in mid-air. Glitch barriers aren't there for you while it lasts.
    if (!carried && !this.line && this.tools.has('clipDash') && tryClipDash(this.clipDash, p, input)) this.emit({ type: 'clipDash', at: { ...p.pos } });
    let mine = phasing(this.clipDash) && this.glitchNow.length ? solids.filter((b) => !(b as Block).glitch) : solids;
    if (this.cubes.length) mine = [...mine, ...this.cubes.filter((c) => !c.held && c.away <= 0).map(cubeBox)];
    const wire = (this.web || this.boss?.mesh) && !carried ? this.wirePlate(dt) : null;
    if (wire) mine = [...mine, wire.plate];
    const before = { ...p.pos };
    const rails = this.rails();
    if (this.grind && !rails.includes(this.grind.rail)) this.leaveRail(false); // (its rail's gone from under you)
    const grinding = !!this.grind && !carried && !this.line;
    // (a lane hop: the stick's no say till you're down)
    const held = this.hop ? { ...input, moveX: 0, moveZ: 0 } : input;
    // Thrown by a coil: the throw's its own, the stick only leans on it
    const ride = this.springs?.ride ?? null;
    if (ride) {
      p.stun = 0;
      p.slide = 0;
      const w = wishDir(p.yaw, input.moveX, input.moveZ);
      p.vel.x = ride.vx + w.x * SPRINGS.lean;
      p.vel.z = ride.vz + w.z * SPRINGS.lean;
    }
    const ev: StepEvents = grinding ? this.rideRail(input, dt) : carried ? still : this.line ? this.pullLine(input, dt) : stepPlayer(p, ride ? { ...held, moveX: 0, moveZ: 0, jumpHeld: false, jumpPressed: false } : held, dt, mine, ride ? { ...this.tuning, airAccel: 0 } : this.tuning, this.water);
    if (ev.stroked) this.emit({ type: 'swim', what: 'kick', at: { ...p.pos } });
    if (ev.jetted) this.emit({ type: 'swim', what: 'jet', at: { ...p.pos } });
    if (ev.jumped && wire && wire.lift > 0) p.vel.y += Math.min(WEB.lift, wire.lift); // (off the front of a swell: up you go)
    this.updateWeb(dt);
    if (this.deep && !carried && !this.line) this.updateDeep(dt, mine);
    if (ride) {
      ride.t += dt;
      if (p.grounded || ride.t > ride.time + 2 || (Math.abs(p.vel.x) + Math.abs(p.vel.z) < 0.01 && Math.abs(ride.vx) + Math.abs(ride.vz) > 1)) {
        this.springs!.ride = null;
        if (p.grounded) {
          // (You land on your feet: no sliding on off the far edge)
          const k = Math.min(1, SPRINGS.land / (Math.hypot(p.vel.x, p.vel.z) || 1));
          p.vel.x *= k;
          p.vel.z *= k;
          this.emit({ type: 'coil', what: 'down', at: { ...p.pos } });
        }
      }
    }
    if (this.hop) {
      this.hop.t += dt;
      if (this.hop.t > this.hop.time + RUN.hopLate || p.grounded || this.line) this.hop = null;
    }
    const bending = this.runRules && !this.grind && !this.hop && !this.line && !p.grounded && this.bendJump(rails, input, dt);
    if (this.runRules && !bending && !this.grind && !this.hop && !this.line && !p.grounded && p.vel.y < 0) this.railMagnet(rails, dt);
    this.leanDown(dt);
    this.crashes();
    this.stepHazards();
    // Coming down onto a rail: on you get
    this.railWait = Math.max(0, this.railWait - dt);
    if (!this.grind && !p.grounded && !carried && (!this.line || this.line.swing) && !this.cinema && rails.length) {
      const g = (this.hop && tryCatch([this.hop.rail], p.pos, p.vel, p.yaw, null, 0)) || tryCatch(rails, p.pos, p.vel, p.yaw, this.lastRail, this.railWait);
      const run = this.runRules;
      if (g && run) {
        g.min = run.min;
        g.speed = Math.max(g.speed, run.catch);
        // (and always on along the line: never back down it, however you came down on the rail. A grind run's rails
        // are laid the way it goes)
        g.dir = 1;
      }
      if (g && this.line) {
        // Swung onto a rail: the line lets go
        this.line = null;
        this.emit({ type: 'lineEnd' });
      }
      if (g && isEdge(this.boss?.cull?.full, g.rail)) g.dir = 1; // (CULL's edges: they only go one way, up to its lens)
      if (g) {
        this.grind = g;
        this.hop = null;
        p.slide = 0;
        p.dash = 0;
        p.airJumps = p.maxAirJumps;
        this.emit({ type: 'grindStart', at: { ...p.pos }, laid: !!g.rail.laid });
      }
    }
    if (this.level.vantages || this.level.loops || this.level.gazes) this.stepVantage(before, dt);
    if (this.viewports && !carried && !this.line) this.throughViewports(input, ev, dt);
    // A sorting belt carries you along on it; a scrub field wipes your viewports as you go through
    if (!carried && !this.line && p.grounded) {
      const belt = beltUnder(bodyBox(p.pos, bodyOf(p)), solids);
      if (belt) moveAndCollide(p.pos, bodyOf(p), { x: belt.x * dt, y: 0, z: belt.z * dt }, mine);
    }
    const fields = this.level.fields;
    if (fields && this.viewports && inField(bodyBox(p.pos, bodyOf(p)), fields)) {
      if (this.viewports.ports[0] || this.viewports.ports[1]) {
        this.viewports.ports = [null, null];
        this.emit({ type: 'fieldScrub', at: { ...p.pos } });
      }
    }
    stepClipDash(this.clipDash, p, dt, this.glitchNow);
    if (this.plunging) this.holdFall(dt);
    // A current (Mission 3) carries you along while you're in it, in the water
    if (!carried && !this.line && p.inWater && this.level.currents) {
      const c = this.level.currents.find((k) => { const b = k.box; return p.pos.x > b.min.x && p.pos.x < b.max.x && p.pos.z > b.min.z && p.pos.z < b.max.z && p.pos.y + 0.9 > b.min.y && p.pos.y < b.max.y && currentOn(k, this.time); });
      // A vent lifts you (like a lift band); a current carries you along
      if (c && c.push.y > 0) {
        p.vel.y = Math.max(p.vel.y, c.push.y);
        p.grounded = false;
      } else if (c) moveAndCollide(p.pos, bodyOf(p), { x: c.push.x * dt, y: c.push.y * dt, z: c.push.z * dt }, mine);
    }
    // NORMAL's gravity bands (Mission 6's walkways): lit, they push you along them, or lift you up them
    const drift = !carried && !this.line && !this.cinema && this.level.drifts ? driftAt(this.level.drifts, p.pos, this.time) : null;
    if (drift) {
      if (drift.push.y > 0) {
        p.vel.y = Math.max(p.vel.y, drift.push.y);
        p.grounded = false;
      }
      moveAndCollide(p.pos, bodyOf(p), { x: drift.push.x * dt, y: 0, z: drift.push.z * dt }, mine);
    }
    if (drift !== this.drift && drift) this.emit({ type: 'drift', at: { ...p.pos }, lift: drift.push.y > 0 });
    this.drift = drift;
    // The Gravity Boots: up grip walls, and hanging from grip ceilings
    const grip = !carried && !this.line && this.tools.has('gravityBoots') ? gripStep(p, input, dt, solids as readonly Block[]) : null;
    // Gravity pads (Mission 6's rooms)
    if (!carried && !this.cinema) this.checkPads(input);
    if (grip && grip !== this.grip) this.emit({ type: 'grip', how: grip });
    this.grip = grip;
    if (ev.splash) this.emit({ type: 'splash', at: { x: p.pos.x, y: this.waterSurfaceAt(p.pos), z: p.pos.z } });
    if (ev.slid) this.emit({ type: 'slide' });
    if (ev.jumped) this.emit({ type: 'jump' });
    if (ev.airJumped) this.emit({ type: 'airJump', at: { ...p.pos } });
    if (ev.landed) this.landed = ev.landSpeed;
    if (ev.landed) this.emit({ type: 'land', speed: ev.landSpeed });

    if (p.grounded || (this.grind && this.level.grindRun) || (this.deep && p.inWater)) { // (a grind run's checkpoints are over its rails)
      for (const cp of this.level.checkpoints) {
        const a = cp.area;
        if (cp === this.checkpoint || !a) continue;
        if (p.pos.x > a.min.x && p.pos.x < a.max.x && p.pos.y > a.min.y && p.pos.y < a.max.y && p.pos.z > a.min.z && p.pos.z < a.max.z) {
          this.checkpoint = cp;
          this.emit({ type: 'checkpoint' });
          this.ghosted();
        }
      }
    }

    this.player.maxAirJumps = this.tools.has('springBoots') ? 1 : 0;
    this.updateCulling(dt);
    this.updateUnfold(dt);
    this.updateStory(input);
    if (this.updateCollapse(dt)) return;

    // Doors
    let doorsMoved = false;
    this.doors.forEach((d, index) => {
      const before = d.open;
      const ev = stepDoor(d, dt, p.pos);
      if (d.open !== before) doorsMoved = true;
      if (ev === 'opening') this.emit({ type: 'doorOpening', index });
      if (ev === 'closing') this.emit({ type: 'doorClosing', index });
      if (ev === 'locked') this.emit({ type: 'doorLocked', index });
    });
    if (doorsMoved) this.updateSolids();

    const goal = this.level.goal;
    if (goal) {
      const c = this.chest();
      if (Math.hypot(c.x - goal.x, c.y - goal.y, c.z - goal.z) < GOAL_REACH) {
        this.winning = CLEAR_TIME;
        p.vel = v3();
        this.emit({ type: 'stageClear' });
        return;
      }
    }

    const spiked = (this.level.spikes ?? []).some((k) => p.pos.x > k.min.x && p.pos.x < k.max.x && p.pos.z > k.min.z && p.pos.z < k.max.z && p.pos.y < k.max.y && p.pos.y > k.min.y - 1);
    this.fallTop = p.grounded || this.carry || this.boss?.normal?.act === 4 ? p.pos.y : Math.max(this.fallTop, p.pos.y);
    const fell = this.level.fallFar !== undefined && this.fallTop - p.pos.y > this.level.fallFar;
    const lens = this.boss?.cull?.full?.inside, outOfLens = !!lens && p.pos.y < lens.floor - 5;
    if (p.pos.y < this.level.killY || spiked || fell || outOfLens) {
      this.fallTop = -Infinity;
      this.emit(spiked ? { type: 'spiked', at: { ...p.pos } } : { type: 'pit' });
      this.hurt(this.boss?.penrose?.act === 3 && this.boss.mode !== 'dormant' ? PENROSE.tiles.fall : PIT_DAMAGE, null, true);
      // Fell out of a turning room: it's back as it was, so you can get in again
      if (this.rooms.length) this.resetRooms(false);
      // Caught by CULL's sweep (or just fell): the way from your checkpoint on is there again, the clock reset
      this.rewindSweep();
      const sb = this.boss;
      if (sb?.spline && sb.mode !== 'dormant' && sb.spline.act !== 'wait') this.backOnCircuit(sb);
      else if (sb?.edge?.split && sb.mode !== 'dormant') this.backOnSquare(sb);
      else if (sb?.penrose && sb.mode !== 'dormant') {
        // Down through its tiles (or off the edge): back up on the rim, the side you fell from
        const q = this.player, dx = q.pos.x - sb.pos.x, dz = q.pos.z - sb.pos.z, k = 24.4 / Math.max(0.5, Math.abs(dx), Math.abs(dz));
        q.pos = { x: sb.pos.x + Math.max(-24.4, Math.min(24.4, dx * k)), y: sb.pos.y + 0.05, z: sb.pos.z + Math.max(-24.4, Math.min(24.4, dz * k)) };
        q.vel = v3();
        q.stun = 0;
        q.yaw = Math.atan2(q.pos.x - sb.pos.x, q.pos.z - sb.pos.z);
        q.pitch = -0.5;
        this.line = null;
        this.invuln = INVULN_TIME * 1.5;
      }
      else if (outOfLens) {
        p.pos = { x: FIELD_MIDDLE.x, y: lens!.floor + 0.05, z: FIELD_MIDDLE.z + 3 };
        p.vel = v3();
        this.invuln = INVULN_TIME * 1.5;
      }
      else if (sb?.clip && sb.clip.act > 0) this.backOnIsland(sb);
      else if (sb?.ray && sb.mode !== 'dormant') this.player.pos = { x: sb.spawn.x, y: sb.spawn.y + 0.1, z: sb.spawn.z + 9 };
      else if (this.champ?.state === 'on') {
        // Off a champion's ground: back on it, on the side you came in
        const c = this.champ.spec;
        p.pos = { x: c.at.x, y: c.at.y + 0.05, z: c.ground.z1 - 1.6 };
        p.vel = v3();
        p.yaw = 0;
        this.invuln = INVULN_TIME * 1.5;
      }
      else this.placeAtCheckpoint();
      if (this.dying > 0) return;
    }

    this.handleFire(input, dt);
    if (this.cubes.length || this.level.sorter) this.stepCubes(dt);
    this.stepSorter(dt);

    // Player shots
    const targets = this.hittables();
    const homing = this.overdrive > 0 && this.lock?.alive ? this.lock.pos : null;
    for (let i = this.shots.length - 1; i >= 0; i--) {
      const shot = this.shots[i];
      if (homing && shot.seek) shot.vel = steer(shot.vel, shot.pos, homing, dt);
      const hit = stepShot(shot, dt, solids, targets);
      if (!hit) continue;
      const n = this.enemies.length;
      const onBoss = hit.kind === 'target' && hit.index === n;
      const damage = CHARGE.damage[shot.level] * (shot.power ? (onBoss ? shot.power.boss : shot.power.other) : 1);
      // On a machine's top, or in its back: a CRIT
      const foe = hit.kind === 'target' && hit.index < n ? this.enemies[hit.index] : null;
      const crit = !!foe && isCrit(hit.point, shot.vel, foe.pos, foe.radius, foe.yaw);
      if (shot.burst) {
        // The walker's shell: whatever it hit takes the shell, then everything round it the burst
        this.shots.splice(i, 1);
        if (hit.kind === 'target') this.hitTarget(hit.index, damage, 'buster', hit.point, shot.vel, crit);
        this.shellBurst(hit.point);
        continue;
      }
      if (onBoss && shot.parried && this.boss?.ray && raySunned(this.boss)) {
        this.shots.splice(i, 1);
        this.emit({ type: 'ray', what: 'sunBack', at: bossCentre(this.boss) });
        this.emit({ type: 'bossHit', at: hit.point, weak: true });
        continue;
      }
      let pierce = false;
      if (hit.kind === 'wall' && this.hitPicture(hit.point)) { this.shots.splice(i, 1); continue; }
      if (hit.kind === 'wall' && !this.chipBarricade(hit.point, damage)) this.emit({ type: 'shotWall', at: hit.point });
      // A full charge blasts straight through anything it destroys.
      if (hit.kind === 'target') pierce = this.hitTarget(hit.index, damage, 'buster', hit.point, shot.vel, crit) === 'killed' && shot.level === 2;
      if (!pierce) this.shots.splice(i, 1);
    }
    this.updateRing(dt);
    this.updateBubbles(dt);
    if (this.walker) this.updateWalker(input, dt);
    else this.updateBlade(input, dt);
    this.updateCosmos(dt);
    this.updateSweep(dt);
    this.updateSprings(dt);
    this.updateLoose(dt);
    this.updateSlices();
    this.updateWatch(input, dt);
    if (this.updateGlow(dt)) return;
    this.updateShell(dt);
    if (this.range) {
      const was = this.range.t;
      if (stepRange(this.range, dt)) this.emit({ type: 'rangeOut' });
      else if (this.range.running && was < 0 && this.range.t >= 0) this.emit({ type: 'rangeGo' });
    }
    if (this.level.home) this.updateHome(dt);
    this.updateCores(dt);
    this.updateRooms(dt);
    this.updateWeights(dt);
    if (this.sheets.length) this.updateSheets(dt);

    // Boss
    const b = this.boss;
    if (b) {
      const nr = b.normal?.room;
      const inArena = !!nr && Math.abs(p.pos.x - nr.centre.x) < nr.half - 1.5 && Math.abs(p.pos.z - nr.centre.z) < nr.half - 1.5 && Math.abs(p.pos.y + 1 - nr.centre.y) < nr.half;
      if (b.mode === 'dormant' && (this.doors.some((d) => d.state === 'locked') || (b.edge && this.inSquare(b)) || ((b.ray || b.fog) && this.onRoof(b)) || inArena || (b.clip && onIsland(b, p.pos)) || (b.scale && this.inPlaza(b)) || (b.penrose && this.inCourt(b)) || (b.spline && this.inYard(b)) || (b.cull && this.arena && inVoid(p.pos)))) {
        startIntro(b);
        if (b.cull) b.cull.cinematic = !!this.arena && !this.arena.broken; // the first time: CULL culls its hall
        if (b.vertex) {
          b.vertex.cinematic = !this.vertexSeen; // the first time: it drops in through the roof
          this.vertexSeen = true;
        }
        if (b.fog) {
          b.fog.cinematic = !this.fogSeen; // the first time: it comes across the pond at you, snuffing the lanterns
          this.fogSeen = true;
        }
        if (b.mesh) {
          b.mesh.cinematic = !this.meshSeen; // the first time: the floor gets up
          this.meshSeen = true;
          if (b.mesh.cinematic) {
            // In off the threshold, facing it (the camera's on you to start)
            const dx = p.pos.x - b.pos.x, dz = p.pos.z - b.pos.z, l = Math.hypot(dx, dz) || 1;
            p.pos = { x: b.pos.x + (dx / l) * 14, y: b.mesh.floorY + 0.4, z: b.pos.z + (dz / l) * 14 };
            p.vel = { x: 0, y: 0, z: 0 };
            p.yaw = Math.atan2(dx / l, dz / l);
          }
        }
        if (b.depth) {
          b.depth.cinematic = !this.depthSeen; // the first time: it stacks itself up out of the floor
          this.depthSeen = true;
          if (b.depth.cinematic) {
            // In from the door, facing it
            p.pos = { x: b.pos.x + 3, y: b.depth.floorY, z: b.pos.z + 11 };
            p.vel = { x: 0, y: 0, z: 0 };
            p.yaw = Math.atan2(3, 11);
          }
        }
        if (b.ray) {
          b.ray.cinematic = !this.raySeen; // the first time: it comes up over the edge, opens, and finds you
          this.raySeen = true;
          if (b.ray.cinematic) {
            // Out on its floor, facing the middle of it
            p.pos = { x: b.spawn.x, y: b.spawn.y, z: b.spawn.z + 10 };
            p.vel = { x: 0, y: 0, z: 0 };
            p.yaw = 0;
          }
        }
        if (b.edge) {
          b.edge.cinematic = !this.edgeSeen; // the first time: he's up on a roof over the square
          this.edgeSeen = true;
          if (b.edge.cinematic) {
            // In from the avenue, looking up at him
            const e = b.edge;
            p.pos = this.level.boss?.stand ? { ...this.level.boss.stand } : { x: (e.min.x + e.max.x) / 2, y: e.floorY, z: e.max.z - 2 };
            p.vel = { x: 0, y: 0, z: 0 };
            p.yaw = 0;
          }
        }
        if (b.normal) {
          b.normal.cinematic = !this.normalSeen; // the first time: its room lights up, its rings lock the wells
          this.normalSeen = true;
          if (b.normal.cinematic) {
            // In from the door, facing it
            const c = b.normal.room.centre;
            p.pos = { x: c.x, y: c.y - b.normal.room.half, z: c.z + 9 };
            p.vel = { x: 0, y: 0, z: 0 };
            p.yaw = 0;
          }
        }
        if (b.clip) {
          b.clip.cinematic = !this.clipSeen; // the first time: it renders in, copies itself, snaps back
          this.clipSeen = true;
          if (b.clip.cinematic) {
            // A few steps onto the island from the landing (the way in), facing its middle
            const h = b.clip.home;
            p.pos = { x: h.x, y: b.clip.floorY, z: h.z + 7 };
            p.vel = { x: 0, y: 0, z: 0 };
            p.yaw = 0;
          }
        }
        if (b.face) {
          b.face.cinematic = !this.faceSeen; // the first time: its hall powers up, its shell builds round it
          this.faceSeen = true;
          if (b.face.cinematic) {
            // You've walked on in while it talks: down off the landing, facing it (so the fight starts
            // with the camera in the hall, not back in the doorway's water)
            const h = b.face.home;
            const dx = p.pos.x - h.x, dz = p.pos.z - h.z, l = Math.hypot(dx, dz) || 1;
            p.pos = { x: h.x + (dx / l) * 8, y: b.face.floorY, z: h.z + (dz / l) * 8 };
            p.vel = { x: 0, y: 0, z: 0 };
            p.yaw = Math.atan2(dx / l, dz / l);
          }
        }
        if (b.spline) {
          b.spline.cinematic = !this.splineSeen; // the first time: it draws itself in over its yard
          this.splineSeen = true;
          if (!b.spline.cinematic) b.t = SPLINE.introTime - 0.5;
          else {
            // At the roundhouse's open end, looking out over the city
            p.pos = { x: b.pos.x, y: p.pos.y, z: b.pos.z + SPLINE.spur + 5 };
            p.vel = { x: 0, y: 0, z: 0 };
            p.yaw = 0;
            p.pitch = -0.12;
          }
        }
        if (b.penrose) {
          b.penrose.cinematic = !this.vantageSeen; // the first time: it builds itself, a bar at a time
          this.vantageSeen = true;
          b.penrose.resume = this.vantageAct;
          if (!b.penrose.cinematic) b.t = PENROSE.introTime - 0.5;
          else {
            p.vel = { x: 0, y: 0, z: 0 };
            p.yaw = Math.atan2(p.pos.x - b.pos.x, p.pos.z - b.pos.z);
            p.pitch = 0.45;
          }
        }
        if (b.scale) {
          b.scale.resume = this.scaleAct;
          b.scale.cinematic = !this.scaleSeen; // the first time: it grows itself up out of the plaza
          this.scaleSeen = true;
          if (!b.scale.cinematic) b.t = SCALE.introTime - 0.6; // a retry: straight to it
          else {
            // Stood still over it, looking up at where it's growing
            const dx = p.pos.x - b.pos.x, dz = p.pos.z - b.pos.z, l = Math.hypot(dx, dz) || 1;
            p.pos = { x: b.pos.x + (dx / l) * 14, y: b.scale.floorY + 0.05, z: b.pos.z + (dz / l) * 14 };
            p.vel = { x: 0, y: 0, z: 0 };
            p.yaw = Math.atan2(p.pos.x - b.pos.x, p.pos.z - b.pos.z);
            p.pitch = 0.22;
          }
        }
        this.emit({ type: 'bossIntro', name: bossDef(b).name });
        this.closeArena(b);
      }
      if (b.normal) {
        b.normal.turning = this.rooms.some((r) => r.turning && r.spec.id === b.normal!.room.id);
        b.normal.blocks = this.weights.filter((w) => w.spec.room === b.normal!.room.id && w.state !== 'gone').map((w) => w.pos);
      }
      const wasDying = b.mode === 'dying';
      if (b.spline) b.spline.on = !this.grind ? null : this.grind.rail === b.spline.rail ? 'line' : 'lane';
      const out = stepBoss(b, dt, { feet: p.pos, chest: this.chest(), rng: this.rng, sight: (x, y) => this.sight(x, y), eye: this.eye(), look: lookDir(p.yaw, p.pitch), riding: !!this.grind && isEdge(b.cull?.full, this.grind.rail), body: bodyBox(p.pos, bodyOf(p)), grounded: p.grounded, hollows: this.enemies.filter((e) => e.alive && e.kind === 'hollow').length, ghost: ghosted(this.clipDash), safe: this.invuln > 0 || this.dying > 0, ...(b.cull && this.arena ? { spots: this.arena.tiles.filter((t) => t.state === 'here' && !t.dropped && !t.ringed && t.zap < 0 && !t.slide).map((t) => ({ ...t.at })) } : {}) });
      for (const s of out.shots) {
        this.enemyShots.push(s);
        this.emit({ type: 'enemyFire', at: { ...s.pos } });
      }
      if (out.marked) this.emit({ type: 'strikeMarked', at: { ...b.strikes[b.strikes.length - 1].pos } });
      for (const bolt of out.bolts) {
        this.emit({ type: 'bolt', at: { ...bolt.pos } });
        if (boltHits(bolt, p.pos)) this.hurt(VOLT.strikeDamage, bolt.pos);
      }
      const sp = out.spline;
      if (sp && b.spline) {
        for (const what of sp.events) this.emit({ type: 'spline', what, at: { ...b.spline.head } });
        if (sp.gift) this.pickups.push(placedPickup(sp.gift, true));
        const g = this.grind, body = g && (g.boost ?? 0) > 0 ? SLIDE_BODY : bodyOf(p);
        if (this.invuln === 0 && this.dying === 0 && splineStrikes(b, p.pos, body.lo.y, body.hi.y)) {
          this.hurt(SPLINE.hitDamage, null);
          if (g) g.speed = g.min ?? GRIND.min;
          this.emit({ type: 'railCrash', at: { ...p.pos } });
        }
        // Jumping a lash on its line: the nodes you pass in the air count too
        if (!g && b.spline.rail && b.spline.line?.ridden) {
          const n = nearestOnRail(b.spline.rail, p.pos);
          if (n.flat < 2 && p.pos.y - n.pos.y > -0.5 && p.pos.y - n.pos.y < 4) for (const k of grindNodes(b, n.s, n.s)) {
            splineHurt(b);
            this.emit({ type: 'nodeBroken', at: { ...k.pos }, left: b.spline.nodes.filter((q) => q.alive).length });
            this.emit({ type: 'bossHit', at: { ...k.pos }, weak: true });
          }
        }
      }
      const po = out.penrose, look0 = lookDir(p.yaw, 0);
      if (po && b.penrose) {
        if (po.wholeNow !== null) this.emit({ type: 'vantageWhole', whole: po.wholeNow });
        if (po.turned) this.emit({ type: 'vantageTurned', at: penroseEye(b) });
        if (po.marked) this.emit({ type: 'strikeMarked', at: po.marked });
        for (const at of po.melted) {
          if (b.penrose.act !== 3) { this.emit({ type: 'magma', at }); continue; }
          // (over its tiles: the watched ones it hits are knocked out for a bit. Not a shy one: you'd never know, since
          // they're never there when you look)
          (this.level.gazes ?? []).forEach((g) => { if (g.act && !g.shy) g.stones.forEach((k, i) => {
            if (at.x + 1.4 > k.min.x && at.x - 1.4 < k.max.x && at.z + 1.4 > k.min.z && at.z - 1.4 < k.max.z) this.tileOut.set(`${g.group}${i}`, PENROSE.tiles.out);
          }); });
          this.emit({ type: 'tileOut', at });
        }
        if (po.cue) {
          this.vantageAct = b.penrose.act;
          this.emit({ type: 'vantageCue', what: po.cue.what, at: po.cue.at });
          // (a new act: something to be going on with, on the rim, your side)
          if (po.cue.what === 'floor' || po.cue.what === 'away') {
            const dx = p.pos.x - b.pos.x, dz = p.pos.z - b.pos.z, k = 24.2 / Math.max(0.5, Math.abs(dx), Math.abs(dz));
            this.dropHealth({ x: b.pos.x + dx * k, y: b.pos.y + 0.6, z: b.pos.z + dz * k });
          }
        }
        const floorless = this.tiled;
        if (floorless !== this.culled.has('courtFloor')) {
          if (floorless) this.cullGroup('courtFloor', 'hidden');
          else {
            this.restoreGroup('courtFloor');
            if (p.pos.y < b.pos.y + 0.05 && p.pos.y > b.pos.y - 4) p.pos.y = b.pos.y + 0.05; // (it comes back under you)
          }
        }
        if (po.done) {
          this.emit({ type: 'vantageCue', what: 'dashed', at: { x: p.pos.x + look0.x * 2, y: b.pos.y + 0.2, z: p.pos.z + look0.z * 2 } });
          this.hitBoss(99, 'buster', penroseCentre(b));
        }
        for (const m of b.penrose.marks) {
          if (penroseMarkHits(m, p.pos, strikeRadius(b))) {
            m.hit = true;
            this.hurt(PENROSE.strike.damage, m.pos);
          }
        }
        // Its magma: stand in it and it burns, and throws you up out of it
        this.magmaWait = Math.max(0, this.magmaWait - dt);
        const pool = b.penrose.magma.find((k) => inMagma(k, p.pos));
        if (pool && this.magmaWait === 0 && this.dying === 0) {
          this.magmaWait = PENROSE.magma.every;
          this.hurt(PENROSE.magma.damage, null);
          p.vel.y = Math.max(p.vel.y, PENROSE.magma.hop);
          p.grounded = false;
          this.emit({ type: 'magmaBurn', at: { ...p.pos } });
        }
      }
      const so = out.scale;
      if (so && b.scale) {
        if (so.slam) this.emit({ type: 'scaleSlam', at: so.slam });
        if (so.grow) this.emit({ type: 'scaleGrow', at: bossCentre(b) });
        if (so.dashed) this.emit({ type: 'scaleDash', at: bossCentre(b) });
        if (so.cue) this.emit({ type: 'scaleCue', ...so.cue });
        if (so.hit) this.hurt(so.hit.damage, so.hit.from);
        if (so.hammer) this.hammerLands(so.hammer);
        if (so.shift) {
          const at = so.shift === 'small' ? this.level.proportion!.small! : this.level.proportion!.giant!;
          this.resize(so.shift, at.at, 0);
        }
        // The last of it, underfoot
        if (treadScale(b, p.pos)) this.hitBoss(1, 'buster', { ...b.pos });
        for (const w of b.scale.rings) {
          if (scaleRingHits(w, p.pos)) {
            w.hit = true;
            this.hurt(b.scale.act === 2 ? SCALE.huge.ring.damage : SCALE.slam.damage, w.centre);
          }
        }
      }
      const vo = out.vertex;
      if (vo && b.vertex) {
        if (vo.landed) this.emit({ type: 'vertexLand', at: vo.landed });
        if (vo.wave) this.emit({ type: 'vertexWave', at: vo.wave });
        if (vo.opened) this.emit({ type: 'vertexOpen', at: vo.opened });
        if (vo.aim) this.emit({ type: 'vertexAim', at: { ...b.pos } });
        if (vo.launched) this.emit({ type: 'vertexLaunch', at: vo.launched });
        if (vo.rebound) this.emit({ type: 'vertexRebound', at: vo.rebound });
        if (vo.flare) this.emit({ type: 'vertexFlare', at: { ...b.pos } });
        if (vo.pinball) this.emit({ type: 'vertexPinball', at: { ...b.pos } });
        if (vo.camp) this.emit({ type: 'vertexCamp', at: { ...b.pos } });
        for (const w of b.vertex.waves) {
          if (waveHits(w, p.pos)) {
            w.hit = true;
            this.hurt(VERTEX.waveDamage, w.centre);
          }
        }
      }
      const fc = out.face;
      if (fc && b.face) {
        const c = bossCentre(b);
        if (fc.pulse) this.emit({ type: 'facePulse', at: fc.pulse });
        for (const to of fc.launched) this.emit({ type: 'podLaunch', from: { ...c }, to });
        for (const at of fc.latched) this.emit({ type: 'podLatched', at });
        if (fc.podAim) this.emit({ type: 'podAim', at: fc.podAim });
        if (fc.fortify) this.emit({ type: 'faceFortify', at: c });
        if (fc.burst) this.emit({ type: 'faceBurst', at: c });
        if (fc.scanAim) this.emit({ type: 'faceScan', at: c });
        if (fc.scanGo) this.emit({ type: 'faceSweep', at: c });
        for (const q of fc.cues) this.emit({ type: 'faceCue', what: q.what, at: q.at });
        if (fc.pressHit) this.hurt(FACE.mask.damage, { x: p.pos.x, y: p.pos.y, z: b.face.home.z });
        if (fc.scanHit) {
          this.emit({ type: 'faceScanHit', at: { ...p.pos } });
          this.hurt(FACE.scanDamage, { x: b.face.home.x, y: p.pos.y, z: b.face.home.z });
        }
      }
      const ro = out.ray;
      if (ro) {
        for (const c of ro.cues) this.emit({ type: 'ray', what: c.what, at: c.at });
        if (ro.snipe) {
          this.emit({ type: 'snipe', from: ro.snipe.from, to: ro.snipe.to, hit: ro.snipe.hit });
          if (ro.snipe.group) this.cullGroup(ro.snipe.group, 'broken', ro.snipe.to);
        }
        for (const h of ro.hurts) {
          this.hurtBy = h.by;
          this.hurt(h.amount, h.from);
        }
        if (ro.cues.some((c) => c.what === 'act3')) for (const g of [...this.culled]) if (g.startsWith(COVER)) this.restoreGroup(g);
        if (ro.cues.some((c) => c.what === 'sunBack') && b.mode === 'dying') {
          // Its own last look finished it
          this.enemyShots = [];
          this.emit({ type: 'bossDefeated', at: { ...b.pos }, name: bossDef(b).name, boss: b.kind });
          if (this.boltDrops) this.emit({ type: 'boltsGot', n: BOLTS.boss, at: { ...b.pos } });
        }
      }
      const fo = out.fog;
      if (fo) {
        if (fo.beep) this.emit({ type: 'pipBeep', at: fo.beep.at, urgent: fo.beep.urgent, dim: fo.beep.dim });
        for (const c of fo.cues) this.emit({ type: 'fog', what: c.what, at: c.at });
        for (const h of fo.hurts) { this.hurtBy = h.by; this.hurt(h.amount, h.from); }
        if (fo.push && this.dying <= 0) moveAndCollide(p.pos, bodyOf(p), { x: fo.push.x * dt, y: fo.push.y * dt, z: fo.push.z * dt }, solids);
        if (fo.freed) {
          // You've got Pip
          this.enemyShots = [];
          this.emit({ type: 'bossDefeated', at: bossCentre(b), name: bossDef(b).name, boss: b.kind });
          if (this.boltDrops) this.emit({ type: 'boltsGot', n: BOLTS.boss, at: bossCentre(b) });
        }
      }
      const no = out.normal;
      if (no && b.normal) this.normalDoes(b, b.normal, no, dt);
      // The Boots, on the floor: walk over them
      if (this.boots && Math.hypot(p.pos.x - this.boots.x, p.pos.z - this.boots.z) < 1.3 && Math.abs(p.pos.y - this.boots.y) < 2) {
        this.tools.add('gravityBoots');
        this.emit({ type: 'bootsGot', at: { ...this.boots } });
        this.boots = null;
      }
      const dpo = out.depth;
      if (dpo && b.depth) {
        const top = { x: b.pos.x, y: depthTop(b), z: b.pos.z };
        if (dpo.windup) this.emit({ type: 'depthWindup', at: top });
        if (dpo.ring) this.emit({ type: 'depthRing', at: { ...b.pos } });
        if (dpo.marked) this.emit({ type: 'depthMarked', at: dpo.marked });
        for (const at of dpo.fell) this.emit({ type: 'depthColumn', at });
        if (dpo.opened) this.emit({ type: 'depthOpened', at: top, hatch: b.depth.hatch });
        if (dpo.shut) this.emit({ type: 'depthShut', at: top });
        if (dpo.plate !== null) this.emit({ type: 'depthPlate', at: { x: b.pos.x, y: b.pos.y + (dpo.plate + 0.5) * ((DEPTH.height - 0.9) / DEPTH.plates), z: b.pos.z }, i: dpo.plate });
        if (dpo.lid) this.emit({ type: 'depthLid', at: top });
        if (dpo.eye) this.emit({ type: 'depthEye', at: { x: b.pos.x, y: b.pos.y + DEPTH.centreY, z: b.pos.z } });
        if (dpo.sorted) this.emit({ type: 'depthSorted', at: dpo.sorted });
        if (dpo.burst) this.emit({ type: 'depthBurst', at: top });
        if (dpo.shed !== null) this.emit({ type: 'depthShed', at: { x: b.pos.x, y: b.pos.y + (dpo.shed + 0.5) * ((DEPTH.height - 0.9) / DEPTH.plates), z: b.pos.z }, i: dpo.shed });
        if (dpo.down) {
          this.emit({ type: 'depthDown', at: { x: b.pos.x, y: b.pos.y, z: b.pos.z } });
          this.cullGroup('depthTower', 'hidden'); // (nothing left standing there)
        }
        if (dpo.flush) {
          this.emit({ type: 'depthFlush', at: top });
          this.clearViewports();
        }
        // Nobody stands on it: up on its top (out of a ceiling viewport), it shrugs you off, back down to the
        // floor where it can get at you
        const onTop =
          b.mode !== 'dead' && b.mode !== 'dying' && b.mode !== 'dormant' && !this.cinema &&
          Math.abs(p.pos.x - b.pos.x) < DEPTH.half + 0.3 && Math.abs(p.pos.z - b.pos.z) < DEPTH.half + 0.3 && p.pos.y >= depthTop(b) - 0.2;
        if (dpo.aimed) this.emit({ type: 'depthLight', what: 'aim', at: eyeAt(b) });
        if (dpo.lit) this.emit({ type: 'depthLight', what: 'lit', at: eyeAt(b) });
        if (b.depth.beam) this.depthLight(b, dt);
        const dived = onTop && p.grounded ? depthDive(b, this.landed) : 'shut';
        if (dived === 'hit') {
          // The heaviest thing in here: down through its top, and thrown back out of it
          const a = Math.atan2(p.pos.x - b.pos.x, p.pos.z - b.pos.z);
          p.vel = { x: Math.sin(a) * DEPTH.dive.out, y: DEPTH.dive.up, z: Math.cos(a) * DEPTH.dive.out };
          p.grounded = false;
          p.jumping = false;
          this.landed = 0;
          this.invuln = Math.max(this.invuln, 1.6);
          this.emit({ type: 'depthDived', at: { ...p.pos } });
          this.depthStruck(b, { ...p.pos });
        } else if (onTop && (p.grounded || (p.vel.y <= 0 && !(depthAct(b) === 3 && hatchOpen(b))))) {
          let dx = p.pos.x - b.pos.x, dz = p.pos.z - b.pos.z;
          if (Math.hypot(dx, dz) < 0.2) dx = 1;
          const d = Math.hypot(dx, dz);
          p.vel.x = (dx / d) * DEPTH.shrug.out;
          p.vel.z = (dz / d) * DEPTH.shrug.out;
          p.vel.y = DEPTH.shrug.up;
          p.grounded = false;
          p.jumping = false;
          this.emit({ type: 'depthShrug', at: { ...p.pos }, slow: dived === 'slow' });
          if (depthAct(b) !== 3) this.hurt(DEPTH.contactDamage, null);
        }
        for (const w of b.depth.rings) {
          if (ringHits(w, p.pos)) {
            w.hit = true;
            this.hurt(DEPTH.ringDamage, w.centre);
          }
        }
        for (const m of b.depth.marks) {
          if (markHits(m, p.pos)) {
            m.hit = true;
            this.hurt(DEPTH.markDamage, null);
          }
        }
      }
      const mo = out.mesh;
      if (mo && b.mesh) {
        for (const c of mo.cues) this.emit({ type: 'mesh', what: c.what, at: c.at });
        if (mo.drag && this.dying <= 0) moveAndCollide(p.pos, bodyOf(p), { x: mo.drag.x * dt, y: 0, z: mo.drag.z * dt }, this.solids);
        if (mo.hurt && this.invuln <= 0) this.hurt(mo.hurt.damage, mo.hurt.from);
        if (mo.hurt?.throw && this.dying <= 0) this.throwUp(mo.hurt.throw);
      }
      const uo = out.cull;
      if (uo && b.cull) {
        for (const c of uo.cues) this.emit({ type: 'cull', what: c.what, at: c.at });
        if (uo.changed) this.updateSolids();
        if (b.cull.act > this.cullAct) this.cullAct = b.cull.act;
        if (uo.panelHit) {
          this.emit({ type: 'cull', what: 'panelHit', at: { ...p.pos } });
          this.hurt(PANEL.damage, null);
        }
        if (uo.burnt) this.hurt(CULL.flashDamage, bossCentre(b));
        if (uo.irisWarn) this.emit({ type: 'cull', what: 'irisWarn', at: { ...p.pos } });
        if (uo.iris) {
          this.emit({ type: 'cull', what: 'iris', at: { ...p.pos } });
          this.hurt(INSIDE.irisDamage, null);
        }
        for (const at of uo.summon) {
          const e = createEnemy({ kind: 'hollow', pos: { ...at } });
          e.spawned = true;
          e.warp = WARP_IN;
          this.enemies.push(e);
          this.emit({ type: 'hollowCalled', at: { ...at } });
        }
        if (uo.beat) this.emit({ type: 'cullBeat', at: bossCentre(b), beat: uo.beat });
        if (uo.risen) this.emit({ type: 'fullView', at: bossCentre(b) });
        if (uo.framed) this.emit({ type: 'cullFramed', at: { ...p.pos } });
        if (uo.echo) this.emit({ type: 'cullEcho', at: { ...b.cull.full!.echo!.ghost }, kind: uo.echo });
        for (const at of uo.strikes) this.emit({ type: 'echoStrike', at, kind: b.cull.full?.echo?.kind ?? 'depth' });
        if (uo.echoHurt) this.hurt(uo.echoHurt.damage, uo.echoHurt.at);
        if (uo.captured) {
          this.emit({ type: 'cullCaptured', at: { ...p.pos } });
          this.hurt(FULL.captureDamage, bossCentre(b));
        }
      }
      if (out.clip) this.clipDoes(b, out.clip);
      for (const w of b.normal?.waves ?? []) {
        if (waveHits(w, p.pos)) {
          w.hit = true;
          this.hurt(NORMAL.waveDamage, w.centre);
        }
      }
      for (const w of b.face?.waves ?? []) {
        if (waveHits(w, p.pos)) {
          w.hit = true;
          this.hurt(FACE.pulseDamage, w.centre);
        }
      }
      const eo = out.edge;
      if (eo && b.edge) {
        const e = b.edge;
        if (eo.slashStart !== null) this.emit({ type: 'edgeSlash', at: { ...b.pos }, combo: eo.slashStart, yaw: b.yaw });
        if (eo.slashing && slashHits(b, p.pos)) {
          e.hitDone = true;
          this.hurt(EDGE.slashDamage, b.pos);
        }
        if (eo.lungeStart) this.emit({ type: 'edgeLunge', at: eo.lungeStart });
        if (eo.lunge && lungeHits(eo.lunge, p.pos)) {
          e.hitDone = true;
          this.hurt(EDGE.lungeDamage, b.pos);
        }
        if (eo.waveAt) this.emit({ type: 'edgeWave', at: eo.waveAt, low: eo.waveLow });
        if (eo.leapAt) this.emit({ type: 'edgeLeap', at: eo.leapAt });
        if (eo.slamAt) {
          this.emit({ type: 'edgeSlam', at: eo.slamAt });
          if (slamHits(eo.slamAt, p.pos)) this.hurt(EDGE.slamDamage, eo.slamAt);
        }
        if (eo.broke) this.emit({ type: 'edgeBroke', at: edgeCentreOf(b) });
        if (eo.phased) this.emit({ type: 'edgePhase', at: eo.phased });
        if (eo.feint) this.emit({ type: 'edgeFeint', at: eo.feint });
        if (eo.dashAt) this.emit({ type: 'edgeDash', at: eo.dashAt });
        if (eo.counter) this.emit({ type: 'edgeCounter', at: eo.counter });
        if (eo.riposte) this.emit({ type: 'edgeRiposte', at: eo.riposte });
        if (eo.read) this.emit({ type: 'edgeRead', at: eo.read });
        if (eo.gridAt) this.emit({ type: 'edgeGrid', at: eo.gridAt });
        if (eo.gridCut) this.emit({ type: 'edgeGridCut', at: { ...b.pos } });
        for (const l of e.lines) {
          if (lineHits(l, p.pos) && p.pos.y < e.floorY + 4) {
            l.hit = true;
            this.hurt(EDGE.grid.damage, null);
          }
        }
        if (eo.bitsAt) this.emit({ type: 'edgeBits', at: eo.bitsAt });
        if (eo.bitFly) this.emit({ type: 'bitFly', at: eo.bitFly });
        for (const k of e.bits) {
          if (bitHits(k, this.chest())) {
            k.hit = true;
            this.hurt(EDGE.bits.damage, k.pos);
          }
        }
        if (eo.siphonAt) this.emit({ type: 'edgeSiphon', at: eo.siphonAt });
        if (eo.downAt) this.emit({ type: 'edgeDown', at: eo.downAt });
        if (eo.sliced) {
          this.cullGroup('sqRoof', 'cut');
          this.emit({ type: 'edgeRoof', at: { ...b.pos } });
        }
        if (eo.split) {
          // Everything round the square, its rim, and the cross through its middle
          for (const g of ['sqRoof', 'sqCity', 'sqRim', 'sqCross']) this.cullGroup(g, 'cut');
          this.emit({ type: 'edgeSplit', at: { ...b.pos } });
        }
        if (eo.armed !== null) this.emit({ type: 'breaker', pylon: eo.armed, at: { ...e.pylons[eo.armed].breaker } });
        if (eo.zapped !== null) {
          // (On the ground there, it goes through you too: be in the air)
          const onYou = islandOf(e, p.pos) === eo.zapped && p.grounded;
          this.emit({ type: 'islandLive', pylon: eo.zapped, at: { ...e.pylons[eo.zapped].at }, onYou });
          if (onYou) this.hurt(EDGE.breaker.damage, null);
        }
        if (eo.live !== null) this.emit({ type: 'pylonLive', pylon: eo.live, at: { ...e.pylons[eo.live].at } });
        if (eo.evaded) this.emit({ type: 'edgeEvaded', at: eo.evaded });
        if (eo.rebooted) this.emit({ type: 'edgeReboot', at: eo.rebooted });
        if (eo.shorted) {
          this.emit({ type: 'edgeShorted', ...eo.shorted, breaker: e.split });
          // Something shaken loose by it: a little health, now and then
          if (++this.shorts % 2 === 1) this.dropHealth({ x: eo.shorted.at.x, y: e.floorY + 2, z: eo.shorted.at.z });
          if (b.mode === 'dying') {
            // The current finished him
            this.enemyShots = [];
            this.emit({ type: 'bossDefeated', at: eo.shorted.at, name: bossDef(b).name, boss: b.kind });
            if (this.boltDrops) this.emit({ type: 'boltsGot', n: BOLTS.boss, at: eo.shorted.at });
          }
        }
        const pb = bodyBox(p.pos, bodyOf(p));
        for (const w of e.waves) {
          if (waveCatches(w, pb)) {
            w.hit = true;
            this.hurt(EDGE.waveDamage, w.pos);
          }
        }
        for (const r of e.rings) {
          if (ringCatches(r, pb)) {
            r.hit = true;
            this.hurt(EDGE.ringDamage, r.centre);
          }
        }
      }
      if (!b.scale?.punt && bossTouches(b, bodyBox(p.pos, bodyOf(p)))) this.hurt(bossDef(b).contactDamage, b.pos); // (not SCALE, knocked flying)
      if (wasDying && b.mode === 'dead') this.victory();
      if (this.winning > 0) return;
    }

    // Enemies
    // Only so many shooters wind up at once: those already at it hold turns; the rest wait theirs
    let turns = this.enemies.filter((e) => e.alive && (e.telegraph > 0 || (e.burst ?? 0) > 0 || e.state === 'aim' || e.state === 'sweep')).length;
    const mayAttack = () => (turns < (this.walker ? TURNS * 2 : TURNS) ? (turns++, true) : false);
    const ctx = { target: this.chest(), targetVel: p.vel, firing: input.fireHeld || input.firePressed ? { from: this.aimFrom(), dir: this.aim() } : null, mayAttack, solids, time: this.time, killY: this.level.killY, rng: this.rng, eye: this.eye(), look: lookDir(p.yaw, p.pitch) };
    const pbox = bodyBox(p.pos, bodyOf(p));
    for (const e of this.enemies) {
      let target = ctx.target;
      if (e.kind === 'collector') target = this.collectorTarget(e);
      // Still warping in: it's forming, and does nothing yet
      if (e.warp && e.warp > 0) {
        e.warp = Math.max(0, e.warp - dt);
        continue;
      }
      // Just yanked in on the Ray Line: dazed a moment, nothing it does counts
      if (e.dazed && e.dazed > 0) {
        e.dazed = Math.max(0, e.dazed - dt);
        continue;
      }
      // Reeling from a hit (knocked back, launched, juggled): moved by it, nothing it does counts
      ebbPoise(e, dt);
      if (this.viewports) this.dropThrough(e, dt);
      if (e.alive && reeling(e)) {
        const falling = -e.vel.y;
        const r = stepStagger(e, dt, solids, this.level.killY, this.time);
        if (e.tossed && !e.alive) this.emit({ type: 'enemyKilled', at: { ...e.pos }, kind: e.kind, crit: false, big: false }); // (off into the dark)
        else if (e.tossed && r.landed) {
          // Down: it's hurt, and so's whatever it came down on
          e.tossed = false;
          const hurt = Math.max(0, falling - TOSS.from) * TOSS.each;
          this.emit({ type: 'sorter', what: 'crashed', at: { ...e.pos } });
          for (const k of this.enemies) if (k !== e && k.alive && !k.under && Math.hypot(k.pos.x - e.pos.x, k.pos.y - e.pos.y, k.pos.z - e.pos.z) < TOSS.under + k.radius) this.hitEnemy(k, hurt, { ...k.pos }, undefined, false, 'blast');
          if (hurt > 0) this.hitEnemy(e, hurt, { ...e.pos }, { x: 0, y: -1, z: 0 }, false, 'blast');
        }
        if (r.pinned) {
          this.emit({ type: 'pinned', at: r.pinned });
          this.hitEnemy(e, REACT.pin.damage, r.pinned);
        }
        if (r.slammed && e.alive) {
          this.emit({ type: 'slammed', at: r.slammed });
          this.hitEnemy(e, REACT.spikeDamage, r.slammed);
        }
        continue;
      }
      const shot = stepEnemy(e, dt, target === ctx.target ? ctx : { ...ctx, target });
      if (e.dodged) {
        e.dodged = false;
        this.emit({ type: 'dodged', at: { ...e.pos } });
      }
      if (shot && shot.fuse && shot.mark && this.level.grindRun && !this.fairMark(shot.mark)) {
        e.timer = RUN.retry; // (a chaser holds its bomb: not where you'd have to dodge it and something else at once)
      } else if (shot) {
        shot.from = e;
        this.enemyShots.push(shot);
        this.emit({ type: 'enemyFire', at: { ...shot.pos } });
      }
      if (e.cue) {
        this.emit({ type: 'kin', kind: e.kind, what: e.cue, at: e.kind === 'hatch' ? { ...e.k!.at } : { ...e.pos } });
        // A HATCH's fist, all the way out: whatever else was stood there gets it as well
        if (e.kind === 'hatch' && e.cue === 'caught') for (const o of this.enemies) if (o !== e && o.alive && !o.under && hatchHits(e.k!, { min: { x: o.pos.x - o.radius, y: o.pos.y - o.radius, z: o.pos.z - o.radius }, max: { x: o.pos.x + o.radius, y: o.pos.y + o.radius, z: o.pos.z + o.radius } })) this.hitEnemy(o, HATCH.thump, { ...o.pos }, { ...e.k!.dir }, false, 'blast');
        e.cue = undefined;
      }
      if (e.kind === 'heavy' || e.rings?.length) this.heavyAttacks(e, pbox);
      if (e.volley) {
        for (const v of e.volley) v.from = e;
        this.enemyShots.push(...e.volley);
        this.emit({ type: 'enemyFire', at: { ...e.pos } });
        e.volley = undefined;
      }
      if (e.kind === 'mine' && touches(e, pbox)) {
        // Bumped into: it goes off now
        e.alive = false;
        e.boom = true;
      } else if (touches(e, pbox)) {
        const blinking = this.invuln > 0;
        this.hurt(contactDamage(e), e.pos);
        rammed(e);
        if (!blinking) recoil(e, p.pos);
      }
      this.blowMine(e);
    }

    // Enemy shots
    for (let i = this.enemyShots.length - 1; i >= 0; i--) {
      const s = this.enemyShots[i];
      if (this.sendBack(s, dt)) { this.enemyShots.splice(i, 1); continue; }
      const r = stepEnemyShot(s, dt * this.rules.shots, s.phase ? [] : solids, ghosted(this.clipDash) ? NOWHERE : bodyBox(p.pos, bodyOf(p)));
      if (!r) continue;
      this.enemyShots.splice(i, 1);
      if (s.blast && (r !== 'expired' || s.fuse)) {
        // A bomb: it bursts where it lands (on you, or near enough)
        this.emit({ type: 'bombBoom', at: { ...s.pos } });
        const c = this.chest();
        if (r === 'player' || Math.hypot(c.x - s.pos.x, c.y - s.pos.y, c.z - s.pos.z) < s.blast) this.hurt(s.damage ?? DRONE.shotDamage, s.pos);
        continue;
      }
      if (r === 'player') this.hurt(s.damage ?? DRONE.shotDamage, s.pos);
      if (r === 'wall') this.emit({ type: 'enemyShotWall', at: s.pos, look: s.look, dir: { ...s.vel } });
    }

    // Pickups
    const box = bodyBox(p.pos, bodyOf(p));
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const k = this.pickups[i];
      if (!stepPickup(k, dt, solids, this.level.killY)) {
        this.pickups.splice(i, 1);
        continue;
      }
      if (this.upgrades.has('pipMagnet') && this.dying === 0) {
        // Pip pulls it in: straight at your chest, through anything
        const c = this.chest();
        const dx = c.x - k.pos.x, dy = c.y - k.pos.y, dz = c.z - k.pos.z;
        const d = Math.hypot(dx, dy, dz);
        if (d < UPGRADE.magnetRange && d > 0.01) {
          const step = Math.min(d, UPGRADE.magnetSpeed * dt) / d;
          k.pos.x += dx * step; k.pos.y += dy * step; k.pos.z += dz * step;
          k.grounded = true; // no falling while it's pulled
          k.vel.y = 0;
        }
      }
      if (this.dying === 0 && touchesPlayer(k, box)) {
        this.pickups.splice(i, 1);
        if (k.kind === 'bolt') {
          this.emit({ type: 'boltsGot', n: boltValue(k), at: { ...k.pos } });
          continue;
        }
        this.emit({ type: 'pickup', at: k.pos, big: k.big, kind: k.kind });
        if (k.kind === 'health') this.healing += healAmount(k);
        else {
          const a = this.arsenal;
          const w = a.equipped !== 'buster' && energyOf(a) < MAX_ENERGY ? a.equipped : neediest(a);
          if (w) a.energy[w] = Math.min(MAX_ENERGY, energyOf(a, w) + healAmount(k));
        }
      }
    }

    // Health ticks in a bar at a time
    if (this.healing > 0) {
      this.healTimer -= dt;
      if (this.healTimer <= 0) {
        this.healTimer = HEAL_TICK;
        if (this.hp < this.maxHp) this.hp++;
        this.healing = this.hp < this.maxHp ? this.healing - 1 : 0;
      }
    }

    if (!this.cleared && this.enemiesLeft === 0 && this.enemies.length > 0) {
      this.cleared = true;
      this.emit({ type: 'cleared' });
    }
  }
}
