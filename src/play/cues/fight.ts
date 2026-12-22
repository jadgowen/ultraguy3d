// The fight: your shots, theirs, what they hit, and being hit.
import { type SimEvent, VICTORY_TIME } from '../../game/sim';
import { WEAPONS } from '../../game/weapons';
import { hitAngle } from '../../hud';
import { SHOT_COLOURS } from '../../render/effects';
import { bossCentre } from '../../game/boss';
import { MISSION1, MISSION6, MISSION9, OVERDRIVE_LINES } from '../../story/script';
import { rumble } from '../../gamepad';
import {
  BLADE_HIT_STOP, WEAK_HIT_STOP, ZAP, airBursts, arm, camera, cockpit, debris, dialogue, feel, hero, hud, impacts, input, particles,
  ricochets, settings, sound, speedLines, view, walkerModel,
} from '../stage';
import { chapter, enemyMeshes, floorUnder, miniMeshes, normalGlances, said, setNormalGlances, setVertexGlances, sim, storyMeshes, vertexGlances } from '../load';
import { dress } from '../bench';
import { cardFrom } from '../cards';
import { KILL_BLAST, bossBlow, champCue, killFeel, kinCue, ultraKey } from './blows';
import type { Heard } from './heard';

/** What each machine breaks into when it's destroyed. */
const DEBRIS: Partial<Record<string, string[]>> = {
  drone: ['#e0503a', '#ffd23f', '#ffffff', '#1a2440'],
  sentry: ['#6a7480', '#f0c020', '#ffffff', '#2a2e36'],
  rammer: ['#e07020', '#f0c020', '#b8c0c8', '#2a2e36'],
  warden: ['#2c3a5a', '#40e8ff', '#ff3040', '#ffffff'],
  bomber: ['#5a6640', '#f0c020', '#ff5030', '#ffffff'],
  splitter: ['#7a3ad0', '#ff60e0', '#ffffff', '#2a2e36'],
  burrower: ['#b06a2a', '#5c4a38', '#d8dce2', '#ffd040'],
  heavy: ['#4a4f58', '#ff6a1f', '#ffd23f', '#6a5a48'],
  eye: ['#3c4048', '#ff5a1f', '#ffffff', '#ffb000'],
};

// --- What the simulation reports, shown ---
const SPARK = ['#fff7b0', '#ffd23f'];
const PINK = ['#ffd0f0', '#ff3b9a'];
/** Getting hit: a hit this big (damage) or more gets the most of it; the freeze (s) and how hard he's thrown back
 *  (the hurt clip's weight) for a small one. */
const HURT_FEEL = { big: 4, stop: 0.06, flinch: 1.4 };

/** Hitting a boss: what counts as a heavy hit (damage: a charged shot's, a cut's), the instant it stops things for
 *  (s); a weakness hit's ring (m) and how far it kicks the view out (degrees). */
const BOSS_HIT = { heavy: 2, heavyStop: 0.04, weakRing: 2.2, weakFov: 5 };

/** Into OVERDRIVE: everything stops this long (s), its shockwave reaches this far (m), the view's thrown this
 *  much wider (degrees). */
const OD_BURST = { stop: 0.14, reach: 6, fov: 14 };

/** OVERDRIVE's lines: said once a session (the first time it's ready, the first time it's on). */
const odSaid = new Set<string>();

/** Shots, hits, falls. */
export function fightCues(ev: SimEvent, { events, chargeShot, charged, ear }: Heard): boolean {
  switch (ev.type) {
    case 'fire':
      if (sim.walker && !events.some((e) => e.type === 'chargeShot')) {
        walkerModel.fired();
        cockpit.fired();
      }
      arm.fire(chargeShot?.level ?? 0);
      if (!charged) hero.fire();
      if (!charged && sim.arsenal.equipped === 'buster') {
        const od = sim.overdrive > 0;
        sound.play('shoot', { volume: od ? 0.4 : 0.32, rate: od ? 1.55 + Math.random() * 0.1 : 1.15 + Math.random() * 0.15 + sim.heat * 0.2 });
        // Each bolt: a spit of sparks off the muzzle, a tick in the hands, a nudge of the view (in overdrive,
        // heavier)
        particles.burst(sim.muzzle(), ['#fff6a0', '#ffffff', '#ffd23f'], 4, 3, 0.035, 0.12, 0);
        rumble(input.padDevice, 40, od ? 0.25 : 0.06, od ? 0.45 : 0.2 + sim.heat * 0.2);
        view.shake = Math.max(view.shake, od ? 0.04 : 0.02);
      }
      if (sim.arsenal.equipped === 'bubble') sound.play('bubble', { volume: 0.6 });
      break;
    case 'chargeShot':
      if (ev.level === 2) rumble(input.padDevice, 120, 0.5, 0.3);
      if (sim.walker && ev.level === 2) walkerModel.cannonFired();
      hero.fire(ev.level);
      sound.play('chargeShot', { volume: ev.level === 2 ? 1 : 0.7, rate: ev.level === 2 ? 0.9 : 1.15 });
      // A blast off the muzzle (a full charge: a bigger one, a boom under it and the view knocked)
      particles.burst(sim.muzzle(), ev.level === 2 ? ['#ffffff', '#7fffd4', '#ffd23f', '#5fb4ff'] : ['#ffffff', '#5fb4ff', '#9fd8ff'], ev.level === 2 ? 22 : 12, ev.level === 2 ? 7 : 5, 0.06, 0.3, 0);
      sound.play('punch', { volume: ev.level === 2 ? 0.55 : 0.35, rate: 0.6 });
      if (ev.level === 2) sound.play('explode', { volume: 0.35, rate: 1.5 });
      if (ev.level !== 2) rumble(input.padDevice, 80, 0.3, 0.3);
      view.shake = Math.max(view.shake, ev.level === 2 ? 0.2 : 0.07);
      break;
    case 'overheat':
      // Too hot: a hiss and a clunk; it vents
      sound.play('glitch', { volume: 0.5, rate: 0.6 });
      sound.play('punchBlock', { volume: 0.5, rate: 0.7 });
      particles.burst(sim.muzzle(), ['#ff6a1a', '#ffffff', '#888888'], 10, 2, 0.05, 0.5, -2);
      break;
    case 'vented': sound.play('select', { volume: 0.3, rate: 1.4 }); break;
    case 'ultraReady':
      sound.play('ready', { volume: 0.6, rate: 0.9 });
      sound.play('chargeShot', { volume: 0.35, rate: 1.6 });
      rumble(input.padDevice, 120, 0.2, 0.7);
      hud.note('OVERDRIVE READY', ultraKey() ? `press ${ultraKey()}` : 'the ULTRA button', 2.2, '#ff4a3a');
      if (!odSaid.has('ready')) {
        odSaid.add('ready');
        dialogue.radio(OVERDRIVE_LINES.ready);
      }
      break;
    case 'overdrive':
      // Into overdrive: a roar, a kick, the screen goes red at the edges
      sound.play('chargeShot', { volume: 1, rate: 0.6 });
      sound.play('zap', { volume: 0.7, rate: 0.8 });
      sound.play('explode', { volume: 0.4, rate: 1.6 });
      // ...and it bursts out of him: everything stops for a beat; a flash, the rim slamming in; he drops into a
      // braced crouch, fist thrown down; a red shockwave tears out flat round his boots and a gold one round
      // his chest, a pillar of light down through him; sparks every way; a boom under the roar; the view
      // thrown wide and settling; a long hard rumble
      {
        const c = sim.chest(), p = sim.player.pos;
        view.hitStop = Math.max(view.hitStop, OD_BURST.stop);
        feel.overdriveBurst();
        hero.land(14);
        airBursts.start({ x: p.x, y: p.y + 0.08, z: p.z }, { colour: '#ff4a3a', reach: OD_BURST.reach, jet: false });
        airBursts.start(c, { colour: '#ffd23f', reach: OD_BURST.reach * 0.55, jet: true });
        particles.burst(c, ['#ff4a3a', '#ffd23f', '#ffffff'], 60, 11, 0.1, 0.6, 0);
        particles.burst({ x: p.x, y: p.y + 0.1, z: p.z }, ['#ff4a3a', '#ff9a3a', '#c9d2dc'], 24, 6, 0.08, 0.5, 4);
        sound.play('land', { volume: 0.7, rate: 0.6 });
        sound.play('punch', { volume: 0.6, rate: 0.5 });
        view.dashKick = Math.max(view.dashKick, OD_BURST.fov);
        speedLines.burst(1);
      }
      view.shake = Math.max(view.shake, 0.38);
      rumble(input.padDevice, 600, 1, 1);
      arm.land(14);
      hud.say('OVERDRIVE!', 1.2);
      if (!odSaid.has('first')) {
        odSaid.add('first');
        dialogue.radio(OVERDRIVE_LINES.first, true);
      }
      break;
    case 'locked':
      feel.setLock(ev.at, true);
      sound.play('select', { volume: 0.55, rate: 2.2 });
      sound.play('zap', { volume: 0.25, rate: 2.4 });
      rumble(input.padDevice, 60, 0.15, 0.6);
      break;
    case 'overdriveEnd':
      feel.setLock(null);
      sound.play('glitch', { volume: 0.35, rate: 1.2 });
      sound.play('select', { volume: 0.3, rate: 0.9 });
      rumble(input.padDevice, 120, 0.3, 0.2);
      break;
    case 'blastReady': sound.play('ready', { volume: 0.35, rate: 1.3 }); break;
    case 'blastWait': sound.play('punchBlock', { volume: 0.25, rate: 1.6 }); break;
    case 'jump': {
      // A leap: the floor kicks up under him (dust out round his boots) and a thump under the whoosh
      const at = sim.player.pos;
      particles.burst({ x: at.x, y: at.y + 0.05, z: at.z }, ['#c9d2dc', '#9aa6b4', '#ffffff'], 12, 3.2, 0.05, 0.3, 6);
      sound.play('jump', { volume: 0.4 });
      sound.play('land', { volume: 0.22, rate: 1.4 });
      rumble(input.padDevice, 40, 0.15, 0.1);
      break;
    }
    case 'airJump':
      hero.airJump();
      // He kicks off the air: a ring of lime light bursts out under his boots, a jet of it fires down, a
      // spray of sparks; a sharp whoosh over a deep thump, the view jolts, a rumble
      airBursts.start(ev.at);
      particles.burst(ev.at, ['#b8ff3a', '#ffffff', '#e8ffb0'], 20, 5, 0.06, 0.35, -1);
      sound.play('jump', { volume: 0.45, rate: 1.35 });
      sound.play('land', { volume: 0.3, rate: 0.75 });
      view.shake = Math.max(view.shake, 0.06);
      rumble(input.padDevice, 70, 0.25, 0.35);
      break;
    case 'land': {
      hero.land(ev.speed);
      if (ev.speed > 6) {
        arm.land(ev.speed);
        // The floor takes it: dust out round his boots, a thud (deeper the harder), the view jolts, a rumble;
        // down from a long drop, a heavier one, and a ring of dust
        const k = Math.min(1, (ev.speed - 6) / 12);
        const at = sim.player.pos;
        particles.burst({ x: at.x, y: at.y + 0.05, z: at.z }, ['#c9d2dc', '#9aa6b4', '#ffffff'], 8 + Math.round(k * 14), 2.5 + k * 3, 0.05 + k * 0.03, 0.3 + k * 0.15, 6);
        sound.play('land', { volume: Math.min(0.75, 0.3 + k * 0.45), rate: 1 - k * 0.25 });
        if (k > 0.5) sound.play('punchBlock', { volume: 0.25 * k, rate: 0.55 });
        view.shake = Math.max(view.shake, 0.03 + k * 0.12);
        rumble(input.padDevice, 60 + Math.round(k * 90), 0.2 + k * 0.4, 0.15 + k * 0.3);
      }
      break;
    }
    case 'slide': {
      // He drops into it: a burst of dust off the floor, a thump as he hits his hip under the whoosh, the view
      // jolts, the speed lines kick, a rumble (sparks fly off the floor behind him while it lasts: below)
      const at = sim.player.pos;
      particles.burst({ x: at.x, y: at.y + 0.05, z: at.z }, ['#c9d2dc', '#9aa6b4', '#ffffff'], 12, 3, 0.05, 0.3, 6);
      sound.play('whoosh', { volume: 0.6, rate: 1.1 });
      sound.play('land', { volume: 0.3, rate: 1.25 });
      view.shake = Math.max(view.shake, 0.05);
      speedLines.burst(0.6);
      rumble(input.padDevice, 120, 0.35, 0.2);
      break;
    }
    case 'shotWall': particles.burst(ev.at, SPARK, 5, 4, 0.05, 0.25, 6); break;
    case 'enemyHit':
      particles.burst(ev.at, ev.crit ? ['#ffd23f', '#ffffff', '#f28c28'] : ['#ffffff', '#fff7b0'], ev.crit ? 10 : 6, ev.crit ? 7 : 5, 0.06, 0.2, 4);
      sound.play('hit', { volume: 0.5, at: ev.at, listener: ear });
      if (ev.dmg !== undefined) {
        feel.hit(ev.crit ? 'crit' : 'hit');
        if (settings.damageNumbers) feel.number(ev.at, ev.dmg, !!ev.crit, ev.key, sim.overdrive > 0);
        if (ev.crit) {
          // A CRIT: a bright ding over the hit, and a buzz
          sound.play('weakHit', { volume: 0.28, rate: 1.7 + Math.random() * 0.1 });
          rumble(input.padDevice, 50, 0.1, 0.45);
        } else rumble(input.padDevice, 30, 0.04, 0.2);
      }
      break;
    case 'enemyKilled':
      cardFrom(ev.kind);
      // The kill: a red X, a thump and a ding, a freeze-frame
      feel.hit('kill');
      sound.play('punch', { volume: 0.45, rate: 1.35 + Math.random() * 0.1 });
      sound.play('select', { volume: 0.35, rate: ev.crit ? 2 : 1.7 });
      killFeel(!!ev.crit || !!ev.big);
      particles.burst(ev.at, DEBRIS[ev.kind] ?? ['#4caf50', '#2e7d32', '#9aa3ad', '#ffffff'], 16, 9, 0.1, 0.6);
      {
        // It goes up: a fireball's flash, a shockwave ring out flat from it, embers rising, a boom under the
        // crack; its parts thrown away from you (a big or critical kill: all of it bigger, the view kicked)
        const big = !!ev.crit || !!ev.big;
        const K = big ? KILL_BLAST.big : KILL_BLAST.plain;
        const c = sim.chest();
        const away = { x: ev.at.x - c.x, z: ev.at.z - c.z };
        const l = Math.hypot(away.x, away.z) || 1;
        impacts.spawn(ev.at, '#ffb040');
        if (big) impacts.spawn(ev.at, '#ffffff');
        airBursts.start(ev.at, { colour: '#ff8a3a', reach: K.ring, jet: false });
        particles.burst(ev.at, ['#ffd23f', '#ff8a3a', '#ff4a1a'], K.embers, 4, 0.05, 0.9, -3);
        sound.play('explode', { volume: K.boom, rate: 1.5 + Math.random() * 0.3, at: ev.at, listener: ear });
        if (big) view.dashKick = Math.max(view.dashKick, KILL_BLAST.fov);
        // It breaks into its own parts
        enemyMeshes.shatter(ev.at, ev.kind, debris, floorUnder(ev.at.x, ev.at.y, ev.at.z), { x: (away.x / l) * K.throw, y: K.throw * 0.3, z: (away.z / l) * K.throw });
      }
      sound.play('enemyDie', { volume: 0.8, at: ev.at, listener: ear });
      // A heavy coming down: a boss's blow
      if (ev.kind === 'heavy') bossBlow(ev.at, { power: 0.9, colour: '#ff6a1f' });
      if (ev.kind === 'eye') bossBlow(ev.at, { power: 1, colour: '#ff5a1f' });
      break;
    case 'enemyFire':
      particles.burst(ev.at, PINK, 4, 2, 0.05, 0.2, 0);
      sound.play('enemyShot', { volume: 0.6, at: ev.at, listener: ear });
      break;
    case 'enemyShotWall': {
      const colour = SHOT_COLOURS[ev.look ?? 'pellet'] ?? '#ff3c9a';
      particles.burst(ev.at, [colour, '#ffffff'], 7, 4, 0.05, 0.25, 8);
      impacts.spawn(ev.at, colour, ev.dir);
      break;
    }
    case 'hurt': {
      // Hit: everything stops for an instant, he's thrown back hard, sparks and a flash off him, a deep punch
      // under the hurt sound, the view and the gauge jolted, a red crescent showing where it came from, a hard
      // rumble (all of it more for a bigger hit)
      const k = Math.min(1, ev.amount / HURT_FEEL.big);
      const c = sim.chest(), p = sim.player;
      rumble(input.padDevice, 200 + 150 * k, 0.8, 0.5 + 0.4 * k);
      hero.hurt(HURT_FEEL.flinch + k * 0.4);
      hud.flashHurt();
      hud.hitFrom(ev.from ? hitAngle(p.yaw, p.pos, ev.from) : null);
      view.hitStop = Math.max(view.hitStop, HURT_FEEL.stop + k * 0.04);
      view.shake = Math.max(view.shake, 0.18 + 0.12 * k);
      particles.burst(c, ['#ff3a2a', '#ffffff', '#ffb040'], 14 + Math.round(10 * k), 6, 0.07, 0.3, 4);
      impacts.spawn(c, '#ff3a2a');
      sound.play('hurt', { volume: 0.75 });
      sound.play('punch', { volume: 0.5 + 0.2 * k, rate: 0.55 });
      break;
    }
    case 'pit': hud.say('FELL!', 1); break;
    case 'spiked':
      hud.say('SPIKES!', 1);
      hud.flashHurt();
      particles.burst(ev.at, ['#ffffff', '#c8d0d8', '#ff5a5a'], 14, 5, 0.06, 0.4, 0);
      sound.play('hurt', { volume: 0.8, rate: 0.9 });
      break;
    case 'bossHit':
      feel.hit(ev.weak ? 'crit' : 'hit');
      if (settings.damageNumbers && ev.dmg !== undefined) feel.number(ev.at, ev.dmg, ev.weak, sim.boss, sim.overdrive > 0);
      {
        // Every hit: a flash and a ring on it, facing back the way the hit came, and the boss's bar jolts. A
        // heavy one (a charged shot, a cut) also stops things for an instant, with a deep punch; a weakness hit
        // hardest of all: a long freeze, a gold ring bursting out of it, the view kicked
        const heavy = (ev.dmg ?? 0) >= BOSS_HIT.heavy;
        const c = sim.chest();
        const dir = { x: ev.at.x - c.x, y: ev.at.y - c.y, z: ev.at.z - c.z };
        impacts.spawn(ev.at, ev.weak ? '#fff27a' : '#fff7b0', dir);
        hud.bossHit(ev.weak ? 2 : heavy ? 1 : 0);
        rumble(input.padDevice, ev.weak ? 160 : heavy ? 90 : 40, ev.weak ? 0.8 : heavy ? 0.4 : 0.1, ev.weak ? 0.8 : heavy ? 0.5 : 0.3);
        if (ev.weak) {
          particles.burst(ev.at, ['#ffffff', '#fff27a', '#7fffd4'], 30, 10, 0.1, 0.45, 2);
          impacts.spawn(ev.at, '#ffffff', dir);
          airBursts.start(ev.at, { colour: '#fff27a', reach: BOSS_HIT.weakRing, jet: false, facing: Math.atan2(dir.x, dir.z) });
          sound.play('weakHit');
          sound.play('punch', { volume: 0.6, rate: 0.6 });
          view.shake = Math.max(view.shake, 0.4);
          view.dashKick = Math.max(view.dashKick, BOSS_HIT.weakFov);
          view.hitStop = Math.max(view.hitStop, WEAK_HIT_STOP);
        } else if (heavy) {
          particles.burst(ev.at, ['#ffffff', '#fff7b0', '#ffb040'], 16, 8, 0.08, 0.3, 4);
          sound.play('hit', { volume: 0.8 });
          sound.play('punch', { volume: 0.45, rate: 0.75 });
          view.shake = Math.max(view.shake, 0.09);
          view.hitStop = Math.max(view.hitStop, BOSS_HIT.heavyStop);
        } else {
          particles.burst(ev.at, ['#ffffff', '#fff7b0', '#3a4fa0'], 10, 6, 0.07, 0.25, 4);
          sound.play('hit', { volume: 0.7 });
          view.shake = Math.max(view.shake, 0.02);
        }
      }
      break;
    case 'deflected':
      if (sim.boss?.cull?.full?.stage === 'rails' && chapter === 'mission9' && !said.has('glance')) {
        said.add('glance');
        dialogue.radio(MISSION9.glance);
      }
      if (sim.boss?.vertex && chapter === 'mission1' && !said.has('vertexShell') && setVertexGlances(vertexGlances + 1) >= 4) {
        said.add('vertexShell');
        dialogue.radio(MISSION1.shell);
      }
      if (sim.boss?.normal && chapter === 'mission6') {
        // Glancing off: drop something on it
        if (sim.boss.normal.act <= 2 && !said.has('normalHint') && setNormalGlances(normalGlances + 1) >= 8) {
          said.add('normalHint');
          dialogue.radio(MISSION6.hint);
        }
      }
      if (ev.dir && sim.boss) ricochets.spawn(ev.at, ev.dir, bossCentre(sim.boss), ev.power);
      particles.burst(ev.at, ['#ffffff', '#c9cfd8'], 4, 7, 0.04, 0.15, 0);
      sound.play('deflect', { volume: 0.5 });
      break;
    case 'bolt': {
      particles.burst({ ...ev.at, y: ev.at.y + 0.2 }, ZAP, 18, 7, 0.08, 0.5, 6);
      const p = sim.player.pos;
      if (Math.hypot(p.x - ev.at.x, p.z - ev.at.z) < 8) view.shake = Math.max(view.shake, 0.25);
      sound.play('zap', { at: ev.at, listener: ear });
      break;
    }
    case 'weaponGot': {
      const w = WEAPONS[ev.id];
      hud.say(`YOU GOT ${w.name}`, VICTORY_TIME);
      hud.note(w.blurb.toUpperCase(), '', VICTORY_TIME, w.light);
      break;
    }
    case 'weaponSwitched': {
      const w = WEAPONS[ev.id];
      dress(ev.id);
      hud.note(w.name, w.blurb, 1.4, w.light);
      sound.play('select', { volume: 0.5 });
      break;
    }
    case 'noEnergy': hud.note('NO ENERGY', '', 0.8, '#ff5a3c'); break;
    case 'ringUp': sound.play('zap', { volume: 0.6 }); break;
    case 'ringThrown': sound.play('whoosh', { volume: 0.6 }); break;
    case 'ringGone': particles.burst(ev.at, SPARK, 8, 4, 0.05, 0.3, 4); break;
    // The miniboss: the field slams up round you; a wave warping in; all of it down
    case 'miniStart':
      hud.say(ev.name, 2.4);
      hud.note('MINIBOSS', sim.mini?.wall ? 'shoot its eyes while they\'re open · keep out of the burning lane' : 'clear every wave', 2.8, '#ff8a3a');
      sound.play('door', { volume: 0.9, rate: 0.6 });
      sound.synth('rumble', { volume: 1, at: ev.at, listener: camera.position, reach: 30 });
      view.shake = Math.max(view.shake, 0.25);
      rumble(input.padDevice, 300, 0.7, 0.5);
      break;
    case 'miniWave':
      if (ev.n > 1) hud.note(ev.n === ev.of ? 'LAST WAVE' : `WAVE ${ev.n} OF ${ev.of}`, '', 1.6, '#ff8a3a');
      sound.play('glitch', { volume: 0.6, rate: 0.7 });
      break;
    case 'miniDone':
      cardFrom('bulwark', true);
      hud.say(`${ev.name}: CLEARED`, 2.4);
      sound.play('checkpoint', { volume: 0.9 });
      sound.play('door', { volume: 0.6, rate: 0.8 });
      break;
    case 'champ': champCue(ev, ear); break;
    // A wall machine: an eye opening (its lane warns), burning its lane, shutting; beaten, coming down
    case 'wallEye':
      if (ev.what === 'open') {
        sound.play('door', { volume: 0.5, rate: 1.4, at: ev.at, listener: camera.position });
        sound.play('chargeShot', { volume: 0.5, rate: 0.7, at: ev.at, listener: camera.position });
      } else if (ev.what === 'beam') {
        sound.play('zap', { volume: 0.9, rate: 0.4, at: ev.at, listener: camera.position });
        view.shake = Math.max(view.shake, 0.12);
      } else sound.play('door', { volume: 0.4, rate: 1.8, at: ev.at, listener: camera.position });
      break;
    case 'wallDown':
      sound.synth('rumble', { volume: 1, at: ev.at, listener: camera.position, reach: 40 });
      bossBlow(ev.at, { power: 1, colour: '#ff7a2a' });
      view.shake = Math.max(view.shake, 0.5);
      rumble(input.padDevice, 900, 0.8, 0.7);
      break;
    // A heavy: its eye burning, its beam, its fists up, the slam
    case 'heavy':
      if (ev.what === 'aim') sound.play('chargeShot', { volume: 0.6, rate: 0.6, at: ev.at, listener: camera.position });
      else if (ev.what === 'sweep') sound.play('zap', { volume: 0.8, rate: 0.5, at: ev.at, listener: camera.position });
      else if (ev.what === 'lift') sound.synth('bash', { volume: 0.7, at: ev.at, listener: camera.position });
      else bossBlow(ev.at, { power: 0.75, colour: '#ff6a1f' });
      break;
    case 'kin': kinCue(ev); break;
    // Machines taking a hit (src/game/react.ts)
    case 'staggered':
      particles.burst(ev.at, ['#ffffff', '#ffd23f'], 5, 4, 0.04, 0.2, 2);
      sound.play('punchBlock', { volume: 0.35, rate: 1.5, at: ev.at, listener: camera.position });
      break;
    case 'launched':
      particles.burst(ev.at, ['#ffffff', '#ff5a6a', '#c9d2dc'], 10, 5, 0.06, 0.3, 4);
      sound.play('whoosh', { volume: 0.6, rate: 1.3 });
      sound.play('punch', { volume: 0.5, rate: 0.9 });
      view.hitStop = Math.max(view.hitStop, BLADE_HIT_STOP);
      break;
    case 'dodged':
      particles.burst(ev.at, ['#ffd23f', '#ff8a3a', '#ffffff'], 6, 3, 0.04, 0.25, 0);
      sound.play('whoosh', { volume: 0.4, rate: 1.8, at: ev.at, listener: camera.position });
      break;
    case 'juggled':
      sound.play('punch', { volume: 0.3, rate: 1.6, at: ev.at, listener: camera.position });
      break;
    case 'pinned': {
      particles.burst(ev.at, ['#c9d2dc', '#9aa6b4', '#ffd23f'], 14, 5, 0.08, 0.4, 6);
      sound.play('land', { volume: 0.7, rate: 0.7, at: ev.at, listener: camera.position });
      sound.play('punchBlock', { volume: 0.6, rate: 0.8, at: ev.at, listener: camera.position });
      view.shake = Math.max(view.shake, 0.12);
      view.hitStop = Math.max(view.hitStop, BLADE_HIT_STOP);
      hud.note('PINNED!', '', 0.5, '#ffd23f');
      break;
    }
    case 'slammed': {
      const floor = floorUnder(ev.at.x, ev.at.y + 0.5, ev.at.z) ?? ev.at.y;
      airBursts.start({ x: ev.at.x, y: floor + 0.06, z: ev.at.z }, { colour: '#ff5a6a', reach: 3, jet: false });
      particles.burst(ev.at, ['#c9d2dc', '#9aa6b4', '#ff5a6a'], 16, 6, 0.08, 0.45, 6);
      sound.play('explode', { volume: 0.45, rate: 0.8, at: ev.at, listener: camera.position });
      view.shake = Math.max(view.shake, 0.2);
      view.hitStop = Math.max(view.hitStop, BLADE_HIT_STOP * 1.5);
      rumble(input.padDevice, 120, 0.6, 0.5);
      hud.note('SPIKED!', '', 0.6, '#ff5a6a');
      break;
    }
    case 'hidden':
      storyMeshes.gone(ev.group);
      miniMeshes?.gone(ev.group);
      break;
    case 'blocked':
      particles.burst(ev.at, ['#fffbc8', '#ff3b9a'], 6, 4, 0.05, 0.2, 0);
      sound.play('deflect', { volume: 0.4 });
      break;
    default: return false;
  }
  return true;
}
