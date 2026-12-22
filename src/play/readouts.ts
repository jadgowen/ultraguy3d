// What the HUD says: health, what's equipped, whose bar's up, the clocks, how seen you are, and how the town's coming down.
import { lookDir } from '../game/player';
import { FOCUS } from '../game/sorter';
import { aimViewport } from '../game/viewport';
import { SEEK, nextSeek } from '../game/home';
import { RANGE, nextMedal } from '../game/range';
import { BOSS_DEFS, phase2 } from '../game/boss';
import { abilityViews } from '../game/abilities';
import { WALKER } from '../story/script';
import { SeenHud } from '../seenHud';
import { abilityKeys, camera, dialogue, hud, save, sound } from './stage';
import { boutLine } from './bout';
import { bout, chapter, rampage, rangeMeshes, said, seekHold, sim } from './load';
import { rangeCount, rangeHold, setRangeCount, setRangeHold, updateHomeToys } from './home';
import { inStageNow, playing } from './flow';

const seenHud = new SeenHud(), darkHud = new SeenHud(['#b8d0c8', '#e8f4ec', '#ff6a5a'], '#dfe8e2');

/** Every number and bar on the screen, as it is this frame. */
export function readouts(dt: number): void {
  hud.setMost(sim.maxHp, sim.maxShell);
  hud.setHealth(sim.hp);
  hud.setShell(sim.tools.has('aegisShell') ? sim.shell : null);
  hud.setFuel(sim.walker ? sim.walker.fuel : null);
  hud.setWeapon(sim.arsenal);
  hud.setAbilities(
    inStageNow() ? abilityViews({ tools: sim.tools, equipped: sim.arsenal.equipped, heat: sim.heat, overheated: sim.overheated, blastWait: sim.blastWait, blastCooldown: sim.blastCooldown, blade: sim.blade, lineWait: sim.lineWait, lining: !!sim.line, dashUsed: sim.clipDash.used, grounded: sim.player.grounded, walker: sim.walker ? { rockets: sim.walker.rockets, salvo: sim.walker.salvo, stomp: sim.walker.stomp } : null }) : [],
    abilityKeys(),
  );
  const b = sim.boss;
  const bossMax = b ? BOSS_DEFS[b.kind].hp : 1;
  // Its last phase: its music turns too (only a boss's own: src/audio.ts lastPhase)
  if (b && b.mode !== 'dormant' && b.mode !== 'intro' && b.mode !== 'dying' && b.mode !== 'dead' && phase2(b)) sound.lastPhase();
  const mini = sim.miniBar();
  hud.setBoss(!b || b.mode === 'dormant' || b.mode === 'dead' ? mini : { name: b.cull?.full || b.mode === 'transform' ? `CULL, FULL VIEW${sim.exMode ? ' EX' : ''}` : BOSS_DEFS[b.kind].name + (sim.exMode ? ' EX' : ''), hp: b.mode === 'intro' ? b.introFill * b.hp : b.hp, max: bossMax });
  hud.setEnemies(sim.enemiesLeft, chapter ? 0 : sim.enemies.length); // the story doesn't count
  hud.setBolts(chapter ? save.bolts : null, chapter === 'hauler', dt);
  if (sim.viewports) {
    const v = sim.viewports;
    const aim = aimViewport(sim.aimFrom(), lookDir(sim.player.yaw, sim.player.pitch), sim.solids, null);
    hud.setPorts({ up: [!!v.ports[0], !!v.ports[1]], can: aim.ok, focus: sim.focus.left / FOCUS.time, slow: sim.focus.on });
  } else hud.setPorts(null);
  const range = sim.range;
  // The range's clock: up while it runs (the count ticking down first), and a while after
  setRangeHold(Math.max(0, rangeHold - dt));
  if (range?.running && range.t < 0) {
    const n = Math.ceil(-range.t);
    if (n < rangeCount && n > 0) {
      setRangeCount(n);
      hud.say(String(n), 0.9);
      sound.play('select', { volume: 0.6, rate: 1 + (RANGE.countdown - n) * 0.12 });
    }
  }
  hud.setClock(range && chapter === 'hauler' && (range.running || rangeHold > 0) && !sim.cinema ? {
    time: range.t,
    late: range.running && range.t > RANGE.limit - 10,
    broken: range.broken,
    total: range.targets.length,
    beat: nextMedal(save.rangeBest),
    best: save.rangeBest,
  } : null);
  if (sim.seek && (sim.seek.running || seekHold > 0) && !range?.running && !sim.cinema) hud.setClock({ time: sim.seek.t, late: sim.seek.t > SEEK.limit - 10, broken: sim.seek.found, total: SEEK.finds, beat: nextSeek(save.seekBest), best: save.seekBest, what: 'FOUND' });
  updateHomeToys(playing ? dt : 0);
  rangeMeshes?.sync(range, save.rangeBest, camera.position, dt);
  // The cut: how far behind you it is (flashing when it's right there)
  if (sim.sweep?.on) {
    const w = sim.sweep, gap = Math.max(0, Math.round(w.gap));
    const shown = !w.held && w.wait <= 0 && (!sim.boss || sim.boss.mode === 'dormant');
    hud.setScore(shown && (gap > 14 || Math.floor(sim.time * 7) % 2 === 0) ? `THE CUT  ${gap} m` : '');
  }
  // How seen you are: by RAY's lights on the way up; by RAY itself, in the dark
  {
    const w = sim.watching, b = sim.boss, hunt = b?.ray && b.mode === 'hunt' ? b.ray.seen : null;
    const up = w && (!b || b.mode === 'dormant') && sim.dying <= 0 ? w.seen : null;
    seenHud.set(sim.cinema ? null : hunt ?? up, hunt !== null ? hunt > 0.02 : !!w?.lit, dt);
    // How far the dark has you, in the marsh
    const g = sim.glow;
    darkHud.set(g && !sim.cinema && sim.dying <= 0 ? g.dark : null, !!g && !g.lit && g.dark > 0, dt);
  }
  if (chapter === 'walker' && sim.level.minis) {
    // SCALE's town: a rampage
    if (rampage.t > 0) {
      rampage.t -= dt;
      if (rampage.t <= 0) {
        // It's over: how big it got
        if (rampage.n >= 8 && !sim.cinema) {
          hud.note(`RAMPAGE ×${rampage.n}`, 'all in one go', 2.4, '#ff5a3a');
          sound.play('ready', { volume: 0.5, rate: 0.8 });
          if (rampage.n >= 20 && !said.has('rampage')) {
            said.add('rampage');
            dialogue.radio(WALKER.rampage);
          }
        }
        rampage.n = 0;
      }
    }
    hud.setScore(rampage.t > 0 && rampage.n >= 3 ? `RAMPAGE ×${rampage.n}` : '');
  }
  if (sim.cores.length) hud.setScore(`PYLONS DOWN ${sim.coresBroken}/${sim.cores.length}${sim.coresStanding ? ` · FACE POWERED BY ${sim.coresStanding}` : ''}`);
  if (bout) hud.setScore(boutLine());
}
