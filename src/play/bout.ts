// The Sketchbook: a boss again, as it was or EX; or SURVIVAL (src/game/survival.ts). Into it, timing it, what's written down
// at the end, and out again to the beach. It's never the story: nothing here's marked done, or moves where you're up to
// (src/play/cues/bout.ts keeps what the story does with a win away from it).
import { BOSS_DEFS } from '../game/boss';
import { RULES, type Rules } from '../game/difficulty';
import { exRules } from '../game/ex';
import { clock, wentDown, wonBout } from '../game/records';
import { RUSH_LEAST, rushBetter, rushBolts, rushDown, rushMedal, startRush } from '../game/gauntlet';
import { SKINS } from '../game/skins';
import { BOONS, type RunEvent, bossDown, leftIn, runBolts, runRules, startRun, stepRun } from '../game/survival';
import { type Fighter, FIGHTERS, chapterOf } from '../levels/bouts';
import { BOOK_AT } from '../levels/hauler';
import { MISSIONS } from '../levels';
import type { BookPage } from '../menu';
import { storeSave } from '../save';
import { dialogue, hud, particles, save, sound } from './stage';
import { type Bout, bout, enemyMeshes, loadBout, sim } from './load';
import { goThrough, goTo, isLoading } from './loading';
import { play, setArriving, setMode } from './flow';

/** Done once CULL's seen. */
export const bookOpen = (): boolean => save.done.includes('mission9');
export const nameOf = (who: Fighter): string => MISSIONS.find((m) => m.id === chapterOf(who))!.boss;
export const colourOf = (who: Fighter): string => MISSIONS.find((m) => m.id === chapterOf(who))!.colour;
export const boutName = (b: Bout): string => (b.rush ? `BOSS RUSH · ${nameOf(b.who!)}` : b.run ? `SURVIVAL · ROUND ${b.run.round}` : `${nameOf(b.who!)}${b.ex ? ' EX' : ''}`);
/** Who you can fight: whoever you've beaten. */
const beaten = (): Fighter[] => FIGHTERS.filter((f) => save.done.includes(chapterOf(f)));

/** Machines down since the last step; and when that was. */
let downed = 0;
let last = 0;
/** What's at the top of the page: how the last one went. */
let result: BookPage['result'] = null;

/** The rules: the file's, and what EX and what you've picked up do to them. */
export function rulesNow(): Rules {
  let r = RULES[save.difficulty];
  if (bout?.ex) r = exRules(r);
  if (bout?.run) r = runRules(bout.run, r);
  return r;
}

function go(b: Bout, after?: () => void): void {
  dialogue.clear();
  goThrough({ name: b.who ? `${nameOf(b.who)}${b.ex ? ' EX' : ''}` : 'SURVIVAL', over: b.run ? `ROUND ${b.run.round}` : b.rush ? `BOSS RUSH · ${b.rush.at + 1} OF ${b.rush.list.length}` : 'THE SKETCHBOOK', colour: b.who ? MISSIONS.find((m) => m.id === chapterOf(b.who!))?.colour : undefined }, () => {
    loadBout(b);
    last = downed = 0;
    result = null;
  }, () => { play(); after?.(); });
}
// (Functions, not consts: the menus are handed them while this file's still waiting its turn to run)
export function startRematch(who: Fighter, ex: boolean): void { go({ who, ex, t: 0, hits: 0, run: null, over: false }); }
export function startSurvival(): void { go({ who: null, ex: false, t: 0, hits: 0, run: startRun(beaten(), Math.random), over: false }); }
/** Everybody, one after another. */
export function startBossRush(): void { const list = beaten(); go({ who: list[0], ex: false, t: 0, hits: 0, run: null, rush: startRush(list), over: false }); }
/** The same again, from the start. */
export function againBout(): void {
  if (!bout) return;
  if (bout.rush) startBossRush();
  else if (bout.run) startSurvival();
  else startRematch(bout.who!, bout.ex);
}
/** Put back at the start of it, without going anywhere (SKYBOX: the glider's own way back). */
export function resetBout(): void { if (bout) bout.t = bout.hits = 0; }

/** The first of it. */
export function boutBegins(): void {
  if (bout?.run && bout.run.phase === 'ready' && bout.run.round === 1) hud.note('SURVIVAL', 'machines, machines, and then a boss · how far can you get?', 5, '#ffd23f');
  if (bout?.ex) sound.play('glitch', { volume: 0.6, rate: 0.6 });
}

/** Fighting (not its entrance, nor its end). */
const live = (): boolean => { const b = sim.boss; return !!b && !['dormant', 'intro', 'dying', 'dead'].includes(b.mode) && !sim.cinema && !sim.finale && sim.dying <= 0; };
export function boutTime(dt: number): void { if (bout) bout.t += dt; }
export function machineDown(): void { downed++; }

/** Every frame of it. */
export function boutFrame(): void {
  if (!bout || bout.over) return;
  const dt = Math.max(0, sim.time - last), run = bout.run;
  last = sim.time;
  if (!dt) return;
  if (run && !bout.who) {
    const had = downed, was = sim.enemies.length;
    downed = 0;
    for (const e of stepRun(run, sim, dt, had)) if (runCue(e)) return;
    if (sim.enemies.length !== was) enemyMeshes.build(sim.enemies);
  } else if (live()) {
    bout.t += dt;
    if (run) run.time += dt;
  }
}

/** What's happened in the ring. True if you're somewhere else now. */
function runCue(e: RunEvent): boolean {
  const run = bout!.run!;
  switch (e.type) {
    case 'round':
      hud.say(`ROUND ${e.n}`, 2);
      sound.play('ready', { volume: 0.7 });
      break;
    case 'wave':
      if (e.n > 1) hud.note(e.n === e.of ? 'LAST OF THEM' : 'AND MORE', '', 1.4, '#ff8a3a');
      sound.play('glitch', { volume: 0.6, rate: 0.7 });
      break;
    case 'cleared':
      hud.say(`ROUND ${e.n}: CLEAR`, 2);
      sound.play('checkpoint', { volume: 0.8 });
      break;
    case 'offered':
      hud.note('PICK ONE', 'walk into it: it’s yours till you go down', 3.4, '#ffd23f');
      sound.play('door', { volume: 0.4, rate: 1.7 });
      break;
    case 'boon': {
      const b = BOONS[e.id];
      hud.note(b.name, b.how, 2.6, b.colour);
      sound.play('pickup', { volume: 0.8, rate: 0.8 });
      sound.play('ready', { volume: 0.5, rate: 1.3 });
      particles.burst(e.at, [b.colour, '#ffffff'], 40, 6, 0.1, 0.9, -1);
      break;
    }
    case 'mended': break;
    case 'boss':
      run.hp = sim.hp;
      run.shell = sim.shell;
      go({ ...bout!, who: e.who, ex: e.ex, t: 0 });
      return true;
  }
  return false;
}

/** It's down (or, in the ring, you are). */
export function finishBout(lost = false): void {
  const b = bout!;
  if (b.over || isLoading()) return;
  if (b.run && sim.dying <= 0 && b.who && b.run.phase !== 'over') {
    // SURVIVAL: back to the ring, patched up, something to pick
    const run = b.run;
    go({ ...b, who: null, ex: false }, () => {
      bossDown(run, sim, Math.random);
      hud.note('PICK ONE', 'walk into it: it’s yours till you go down', 3.4, '#ffd23f');
    });
    return;
  }
  if (b.rush && sim.dying <= 0 && !lost) {
    const r = b.rush;
    if (!rushDown(r, b.t, b.hits, b.who === 'skybox' ? null : sim.hp)) return go({ ...b, who: r.list[r.at], t: 0, hits: 0 });
  }
  b.over = true;
  if (b.rush) {
    const r = b.rush;
    if (lost || sim.dying > 0) r.time += b.t;
    const medal = rushMedal(r), pay = rushBolts(r), best = { at: r.at, of: r.list.length, time: r.time, medal }, record = r.at > 0 && rushBetter(best, save.records.rush), had = !!save.records.rush;
    if (record) save.records.rush = best;
    save.bolts += pay;
    result = { title: medal ? `BOSS RUSH: ${medal.toUpperCase()}` : `DOWN TO ${nameOf(r.list[r.at])}`, record: record && had, lines: [`${r.at} OF ${r.list.length} · ${clock(r.time)}`, ...(medal && !r.hits && !b.hits ? ['NOT A SCRATCH'] : []), ...(pay ? [`+${pay} BOLTS`] : [])] };
  } else if (b.run) {
    const { round, time, beaten: down, machines } = b.run, had = save.records.survival, w = wentDown(save.records, round, time), pay = runBolts(b.run), suit = w.suit && !save.skins.includes(w.suit) ? w.suit : null;
    b.run.phase = 'over';
    save.bolts += pay;
    if (suit) save.skins.push(suit);
    result = { title: `ROUND ${round}`, record: w.record && !!had, lines: [`${clock(time)} · ${machines} MACHINES · ${down.length} ${down.length === 1 ? 'BOSS' : 'BOSSES'}`, ...(pay ? [`+${pay} BOLTS`] : []), ...(suit ? [`NEW SUIT: ${SKINS[suit].name}`] : [])] };
  } else {
    const w = wonBout(save.records, b.who!, b.ex, b.t, b.hits), suit = w.suit && !save.skins.includes(w.suit) ? w.suit : null;
    save.bolts += w.bolts;
    if (suit) save.skins.push(suit);
    result = { title: `${boutName(b)}: BEATEN`, record: w.record && !w.first, lines: [clock(b.t), ...(w.clean ? ['NOT A SCRATCH'] : []), `+${w.bolts} BOLTS`, ...(suit ? [`NEW SUIT: ${SKINS[suit].name}`] : [])] };
  }
  storeSave(save);
  openBook();
}

/** The book: SURVIVAL, everybody you've beaten, and how you've done. */
export function openBook(): void {
  if (document.pointerLockElement) document.exitPointerLock();
  setMode('sketchbook');
}
export function book(): BookPage {
  const r = save.records;
  return {
    survival: r.survival ? { round: r.survival.round, time: clock(r.survival.time) } : null,
    fighters: beaten().map((f) => { const b = r.bouts[f]; return { id: f, name: nameOf(f), colour: colourOf(f), best: b?.best ? clock(b.best) : null, clean: !!b?.clean, ex: b?.ex ? clock(b.ex) : null, exClean: !!b?.exClean }; }),
    rush: beaten().length >= RUSH_LEAST ? { of: beaten().length, best: r.rush ? { ...r.rush, time: clock(r.rush.time) } : null } : null,
    result, again: !!bout,
  };
}
/** Shut: on with what you were doing; or, after a fight, home. */
export function closeBook(): void {
  if (bout) leaveBout();
  else play();
}
/** Out of it, and back to the beach, by the easel. */
export function leaveBout(): void {
  result = null;
  setArriving(null);
  goTo('hub', {}, () => {
    sim.player.pos = { x: BOOK_AT.x - Math.sin(BOOK_AT.yaw) * -2.2, y: sim.player.pos.y, z: BOOK_AT.z + Math.cos(BOOK_AT.yaw) * 2.2 };
    sim.player.yaw = BOOK_AT.yaw;
  });
}

/** Up in the corner. */
export function boutLine(): string {
  if (!bout || bout.over) return '';
  const run = bout.run, pylons = sim.cores.length ? ` · PYLONS ${sim.coresStanding}` : '';
  if (bout.rush) return `${bout.rush.at + 1} OF ${bout.rush.list.length} · ${clock(bout.rush.time + bout.t)}${pylons}`;
  if (!run) return `${clock(bout.t)}${pylons}`;
  if (bout.who) return `ROUND ${run.round} · ${clock(run.time)}${pylons}`;
  const left = run.phase === 'wave' ? leftIn(run, sim) : 0;
  return `ROUND ${run.round} · ${clock(run.time)}${left ? ` · ${left} LEFT` : ''}`;
}
/** Its name, as it turns up. */
export const introName = (): string => (sim.boss ? `${BOSS_DEFS[sim.boss.kind].name}${bout?.ex ? ' EX' : ''}` : '');
