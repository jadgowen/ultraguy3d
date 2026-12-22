// What happens when you get somewhere, and what USE does when you're stood by something.
import { BOOK_LINES, CULL_NOW } from '../story/ending';
import { openBook } from './bout';
import { openCards } from './cards';
import { FIRST_CARDS } from '../story/flipside';
import { CULL_GROUPS } from '../levels/prologue';
import { nextMission, renumber } from '../story/order';
import { NEIGHBOUR_IDS, type NeighbourId, STATIONS, nextStation, trophiesToHang, trophiesUp } from '../game/home';
import { NEIGHBOUR_LINES, PIP_NOW, RIVET_NOW, SEEK_LINES, WATCHERS } from '../story/home';
import {
  HAULER, HINTS, HOMECOMING, HUB, type Line, DEPTHWORKS, MISSION1, MISSION2, MISSION3, MISSION4, MISSION5, MISSION6, MISSION7, MISSION8,
  MISSION9, WALKER, VANTAGE, RAILYARD, NOTES, PROLOGUE,
} from '../story/script';
import { storeSave } from '../save';
import { camera, dialogue, hud, particles, save, sound, view } from './stage';
import { goTo } from './loading';
import { chapter, hanging, hauler, setHauler, setStation, sim, station, storyMeshes, theEnd } from './load';
import { endAct1, endAct2, setArriving, setMode, setToldNotYet, startAct4, toldNotYet } from './flow';
import { earnOnce, hangNext, latest, pipTaken, trophyWall } from './home';

export const USE_LABELS: Record<string, string> = {
  page: 'TURN IT OVER',
  home: 'TAKE US HOME',
  cull: 'SIT WITH CULL',
  sketchbook: 'THE SKETCHBOOK',
  cards: 'PLAY FLIPSIDE',
  rivet: 'TALK TO RIVET',
  pip: 'TALK TO PIP',
  table: 'MISSION TABLE',
  bench: "RIVET'S BENCH",
  radio: 'THE RADIO',
  seek: 'RING FOR HIDE AND SEEK',
  ...Object.fromEntries(NEIGHBOUR_IDS.map((id) => [id, `TALK TO ${NEIGHBOUR_LINES[id].name}`])),
  range: 'START THE RANGE',
  wall: 'TROPHY WALL',
  notes: 'NOTES BOARD',
  truck: "RIVET'S TOW TRUCK",
};

/** Pressed the use button at something in the workshop. */
export function interact(id: string): void {
  const pick = <T,>(list: T[]) => list[Math.floor(Math.random() * list.length)];
  let lines: Line[];
  if (id === 'page') return theEnd?.read();
  if (id === 'home') return theEnd?.skip();
  if ((NEIGHBOUR_IDS as readonly string[]).includes(id)) {
    const n = NEIGHBOUR_LINES[id as NeighbourId];
    if (chapter === 'homecoming') lines = WATCHERS[earnOnce('watchers') ? 0 : 1];
    else if (earnOnce(`met-${id}`)) lines = n.first;
    else lines = pick(save.done.includes('mission9') ? n.end : [...n.again, ...(n.later && save.done.includes(n.later.by) ? n.later.lines : [])]);
    storeSave(save);
  } else if (id === 'sketchbook') {
    if (!earnOnce('sketchbook')) return openBook();
    storeSave(save);
    dialogue.talk(BOOK_LINES, openBook);
    return;
  } else if (id === 'cards') {
    if (!earnOnce('cards')) return openCards();
    storeSave(save);
    dialogue.talk(FIRST_CARDS, openCards);
    return;
  } else if (id === 'cull') {
    lines = pick(CULL_NOW);
  } else if (id === 'radio') {
    const s = nextStation(save.done, station);
    setStation(s.music);
    storyMeshes.toys.get('radio')!.userData.station = STATIONS.indexOf(s);
    sound.play('glitch', { volume: 0.25, rate: 1.6 });
    sound.music(s.music);
    hud.note(s.name, s.sub, 3.5, '#ffb040');
    return;
  } else if (id === 'seek') {
    if (sim.seek?.running || pipTaken()) return;
    storyMeshes.toys.get('seek')!.userData.ring = 1.6;
    sound.synth('clang', { volume: 0.6, rate: 1.8 });
    if (earnOnce('seek')) {
      storeSave(save);
      dialogue.talk(SEEK_LINES.first, () => sim.startSeek());
    } else sim.startSeek();
    return;
  } else if (id === 'wall') {
    if (trophiesToHang(save).length) {
      if (hanging === null) hangNext();
      return;
    }
    lines = chapter === 'hub' && !trophiesUp(save).length ? HUB.wall : trophyWall();
  } else if (id === 'rivet') {
    if (chapter === 'hauler') {
      const now = RIVET_NOW[latest()];
      lines = !save.met.includes('hauler') ? HAULER.rivetFirst : now && earnOnce(`rivet-${latest()}`) ? now : pick(now ? [...HAULER.rivet, now, now] : HAULER.rivet);
      if (!save.met.includes('hauler')) {
        save.met.push('hauler');
        }
      storeSave(save);
      sound.play('select', { volume: 0.4 });
      dialogue.talk(lines);
      return;
    }
    const again = save.done.includes('mission1') ? HUB.rivetAfter : HUB.rivetAgain;
    lines = save.met.includes('rivet') ? pick(again) : HUB.rivetFirst;
    if (!save.met.includes('rivet')) {
      save.met.push('rivet');
      storeSave(save);
    }
  } else if (id === 'pip') {
    const now = chapter === 'hauler' ? PIP_NOW[latest()] : undefined, all = chapter === 'hauler' ? (save.done.includes('mission5') ? HAULER.pipBack : HAULER.pip) : HUB.pip;
    lines = now && earnOnce(`pip-${latest()}`) ? now : pick(now ? [...all, now] : all);
  }
  else if (id === 'truck') lines = pick(HAULER.truck);
  else if (id === 'table' && chapter === 'hauler') {
    // (The Depth Works comes before RAY: a save that's already past RAY skips it, and it's on the missions list)
    // (In story order, src/story/order.ts: a save past where a new mission goes is offered it first)
    const next = nextMission(save.done);
    if (!next) {
      // Everything's done: every mission, to play again
      dialogue.talk(renumber(HAULER.tableDone, 'mission9'), () => {
        if (document.pointerLockElement) document.exitPointerLock();
        setMode('missions');
      });
      return;
    }
    else if (next === 'mission8') {
      // Act 4 starts on black
      sound.play('select', { volume: 0.4 });
      dialogue.talk(renumber(HAULER.table8, 'mission8'), () => startAct4());
      return;
    }
    else if (next === 'mission5') {
      sound.play('select', { volume: 0.4 });
      if (pipTaken()) {
        // Seen it already: straight to the marsh
        dialogue.talk(renumber([HAULER.table5[0], HAULER.taken[3]], 'mission5'), () => endAct2());
        return;
      }
      dialogue.talk(renumber(HAULER.table5, 'mission5'), () => {
        // The fog comes in the back, and Pip's gone
        const at = sim.level.npcs?.find((n) => n.id === 'pip')?.pos;
        if (at) {
          const c = { x: at.x, y: at.y + 1.2, z: at.z };
          particles.burst(c, ['#d8e0da', '#b0bcb0', '#ffffff', '#ff4a3a'], 50, 4, 0.2, 1.6, -1);
          sound.play('pip_startle', { volume: 0.9, at: c, listener: camera.position });
        }
        sound.play('wind', { volume: 0.9 });
        storyMeshes.setPip(false);
        sim.away.add('pip');
        if (!save.met.includes('pipTaken')) save.met.push('pipTaken');
        storeSave(save);
        view.shake = Math.max(view.shake, 0.3);
        dialogue.talk(HAULER.taken, () => endAct2());
      });
      return;
    } else {
      sound.play('select', { volume: 0.4 });
      const brief = next === 'mission3' ? HAULER.table : next === 'mission4' ? HAULER.table4 : next === 'mission6' ? HAULER.table6 : next === 'sortie' ? HAULER.tableSortie : next === 'mission9' ? HAULER.table9 : next === 'depthworks' ? HAULER.tableDepth : next === 'walker' ? HAULER.tableWalker : next === 'vantage' ? HAULER.tableVantage : next === 'railyard' ? HAULER.tableRail : HAULER.table7;
      dialogue.talk(renumber(brief, next), () => {
        goTo(next);
      });
      return;
    }
  }
  else if (id === 'table') {
    if (!save.done.includes('mission1')) {
      // The mission starts when the briefing ends
      sound.play('select', { volume: 0.4 });
      dialogue.talk(HUB.table, () => {
        goTo('mission1');
      });
      return;
    }
    if (!save.done.includes('mission2')) {
      sound.play('select', { volume: 0.4 });
      dialogue.talk(HUB.table2, () => {
        goTo('mission2');
      });
      return;
    }
    lines = HUB.tableDone;
  }
  else if (id === 'range') {
    sim.startRange();
    return;
  }
  else if (id === 'bench') {
    // Bolts into upgrades: Rivet says how the first time, then it's straight to the bench
    const open = () => {
      if (document.pointerLockElement) document.exitPointerLock();
      setMode('bench');
    };
    if (!save.met.includes('bench')) {
      save.met.push('bench');
      storeSave(save);
      dialogue.talk(HAULER.bench, open);
    } else open();
    return;
  }
  else if (id === 'notes') {
    lines = save.notes.length
      ? save.notes.filter((n) => NOTES[n]).map((n) => ({ who: 'NOTE' as const, text: `${NOTES[n].title}: ${NOTES[n].text}` }))
      : HUB.notesNone;
  } else return;
  sound.play('select', { volume: 0.4 });
  dialogue.talk(lines);
}

/** The Prologue's story beats, as he walks into them. */
export function storyTrigger(id: string): void {
  if (chapter === 'mission1') return missionTrigger(id);
  if (chapter === 'homecoming') return homecomingTrigger(id);
  if (chapter === 'railyard') {
    const lines = RAILYARD[id];
    if (lines) dialogue.radio(lines);
    return;
  }
  if (chapter === 'vantage') {
    const lines = VANTAGE[id];
    if (lines) dialogue.radio(lines);
    return;
  }
  if (chapter === 'walker') {
    const lines = WALKER[id];
    if (lines) dialogue.radio(lines);
    return;
  }
  if (chapter === 'depthworks') {
    const lines = DEPTHWORKS[id];
    if (id === 'fall') hud.note('FOCUS', 'in the air, hold AIM: everything slows, and you can put a viewport up as you go', 7, '#ffd24a');
    if (id === 'gun') hud.note('VIEWPORT GUN', 'walk into one, out of the other · it keeps your speed', 5, '#9adfff');
    else if (lines) dialogue.radio(lines);
    return;
  }
  if (chapter === 'mission2' || chapter === 'mission3' || chapter === 'mission4' || chapter === 'mission5' || chapter === 'mission6' || chapter === 'mission7' || chapter === 'mission8' || chapter === 'mission9') {
    const lines = (chapter === 'mission2' ? MISSION2 : chapter === 'mission3' ? MISSION3 : chapter === 'mission4' ? MISSION4 : chapter === 'mission5' ? MISSION5 : chapter === 'mission6' ? MISSION6 : chapter === 'mission7' ? MISSION7 : chapter === 'mission8' ? MISSION8 : MISSION9)[id];
    // On the run there's no time to wait: what's happening now cuts in
    if (lines) dialogue.radio(lines, chapter === 'mission7' && id !== 'edge');
    return;
  }
  if (chapter !== 'prologue') return;
  const hint = HINTS[id];
  if (hint) hud.note(...hint, 5, '#9fd8ff');
  if (id === 'cull') {
    // The street goes the moment you're not looking
    for (const g of CULL_GROUPS) sim.cullWhenUnseen(g);
    return;
  }
  if (id === 'arrive') {
    setArriving('prologue');
    goTo('hub');
    return;
  }
  const lines = PROLOGUE[id];
  if (lines) dialogue.radio(lines);
}

/** Mission 1's beats (VERTEX goes on by the same triggers: src/game/springs.ts). */
function missionTrigger(id: string): void {
  const lines = MISSION1[id];
  // (Past the first roofs it all goes by quickly: what's said is about where you are now)
  if (lines) dialogue.radio(lines, id !== 'hop1' && id !== 'roof2');
}

/** The way home: the workshop's gone; Rivet calls; the Hauler flies in; aboard, Act 1 ends. */
function homecomingTrigger(id: string): void {
  if (id === 'look') dialogue.radio(HOMECOMING.look);
  if (id === 'edge') {
    dialogue.talk(HOMECOMING.edge, () => {
      setHauler('coming');
      storyMeshes.haulerArrive();
      dialogue.radio(HOMECOMING.arrive);
    });
  }
  if (id === 'board') {
    if (hauler !== 'here') {
      // Jumped aboard before it's parked: it'll fire again once it is
      if (!toldNotYet) dialogue.radio(HOMECOMING.notYet);
      setToldNotYet(true);
      return;
    }
    endAct1();
  }
}
