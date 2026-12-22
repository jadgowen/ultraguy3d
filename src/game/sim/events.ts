// What goes into a step of the sim, and what comes out: the buttons, and everything that can happen.
import { type ToolId } from '../tools';
import { type ChampKind } from '../champion';
import { type FaceCue } from '../face';
import { type RayCue } from '../ray';
import { type Boss } from '../boss';
import { type FogCue } from '../fog';
import { type GlowCue } from '../glow';
import { type NormalWhat } from '../normal';
import { type ClipWhat } from '../clip';
import { type MeshCue } from '../meshboss';
import { type WebCue } from '../web';
import { type CullCue } from '../cull';
import { type Box, type Vec3 } from '../collision';
import { type Enemy, type EnemyShot } from '../enemies';
import type { Block } from '../level';
import { type Pickup } from '../pickups';
import { type DeepCue } from '../deep';
import { type BallCue, type SeekCue } from '../home';
import { type ChargeLevel } from '../shots';
import { type WeaponId } from '../weapons';
import { type UnfoldCue } from '../unfold';
import { type PortId, type Viewport } from '../viewport';
import { type SplineEvent } from '../spline';
import { type PenroseCue } from '../penrose';
import { type Axis, type ScaleCue } from '../scale';
import { type Resizing, type StretchKind } from '../proportion';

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
  /** EX (src/game/ex.ts): a pattern begins (its name, and the way out of it); something's drawn, goes off, is shot out. */
  | { type: 'exCall'; name: string; how: string }
  /** SURVIVAL: would have gone down, and got back up. */
  | { type: 'spared'; at: Vec3 }
  | { type: 'ex'; what: 'drawn' | 'struck' | 'popped'; at: Vec3 }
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
