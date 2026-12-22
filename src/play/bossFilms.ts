// The words and the music over each boss's film (its shots: src/play/shots.ts).
import { RAY } from '../game/ray';
import { FOG } from '../game/fog';
import { NORMAL } from '../game/normal';
import { CLIP } from '../game/clip';
import { DEPTH } from '../game/depth';
import { MESH } from '../game/meshboss';
import { FULL } from '../game/cullFull';
import { SPLINE } from '../game/spline';
import { PENROSE } from '../game/penrose';
import { SCALE } from '../game/scale';
import { bossCentre } from '../game/boss';
import { DEPTHWORKS, MISSION1, MISSION2, MISSION3, MISSION4, MISSION5, MISSION6, MISSION7, MISSION8, MISSION9, RAILYARD, VANTAGE, WALKER } from '../story/script';
import { EDGE } from '../game/edge';
import { FACE, panelBuilt } from '../game/face';
import { dialogue, hud, particles, sound, view } from './stage';
import { bossTheme, chapter, faceLocked, said, sayOnce, setFaceLocked, sim } from './load';
import { playing } from './flow';

/** What's said over the film that's running, one line to a beat; and what's said as it hands back to you. */
export function bossFilms(): void {
  if (chapter === 'mission6') {
    const b = sim.boss;
    if (b?.normal && sim.cinema) {
      // NORMAL's cinematic: a line to each beat; the music as it points at you
      const C = NORMAL.cine;
      [C.lights[0] + 0.4, C.point + 0.1, C.back + 0.1, C.you].forEach((at, i) => {
        if (b.t >= at && !said.has(`ncine${i}`)) {
          said.add(`ncine${i}`);
          dialogue.radio([MISSION6.intro[i]], true);
        }
      });
      if (b.t >= C.you && !said.has('ncineMusic')) {
        said.add('ncineMusic');
        sound.music(bossTheme());
      }
    } else if (said.has('ncine0') && !said.has('ncineEnd')) {
      said.add('ncineEnd');
      dialogue.radio(MISSION6.plan, true);
    }
  }
  if (chapter === 'mission1' && sim.boss?.vertex) {
    // VERTEX's cinematic: its lines, one to a beat; the music comes in as it lands
    const b = sim.boss;
    if (sim.cinema) {
      [0.4, 3.2, 7.3, 8.6].forEach((at, i) => {
        if (b.t >= at && !said.has(`vcine${i}`)) {
          said.add(`vcine${i}`);
          dialogue.radio([MISSION1.cine[i]], true);
        }
      });
      if (b.vertex!.landedAt > 0 && !said.has('vcineLand')) {
        said.add('vcineLand');
        sound.music(bossTheme());
      }
    }
  }
  if (chapter === 'mission3' && sim.boss?.face) {
    // FACE's cinematic: its lines, one to a beat; the music comes in as its shell seals
    const b = sim.boss;
    if (sim.cinema) {
      [0.5, 2.9, 5.6, FACE.cine.sealAt + 0.2].forEach((at, i) => {
        if (b.t >= at && !said.has(`fcine${i}`)) {
          said.add(`fcine${i}`);
          dialogue.radio([MISSION3.intro[i]], true);
        }
      });
      if (b.t >= FACE.cine.sealAt && !said.has('fcineSeal')) {
        said.add('fcineSeal');
        sound.music(bossTheme());
        sound.play('glitch', { volume: 0.8, rate: 0.6 });
        view.shake = Math.max(view.shake, 0.3);
        particles.burst(bossCentre(b), ['#5fe0ff', '#bff4ff', '#ffffff'], 40, 8, 0.1, 0.6, 0);
      }
      // Each panel as it locks into place: a click
      const f = b.face!;
      const locked = f.panels.filter((_, i) => panelBuilt(f, b.t, i, f.panels.length) >= 1).length;
      if (locked > faceLocked) {
        setFaceLocked(locked);
        sound.play('deflect', { volume: 0.3, rate: 1.6 + locked * 0.02 });
      }
      if (b.t >= FACE.cine.powerFrom && !said.has('fcinePower')) {
        said.add('fcinePower');
        sound.play('zap', { volume: 0.6, rate: 0.5 });
      }
    }
  }
  if (chapter === 'mission9' && sim.boss) {
    // CULL's cinematic: its lines, one to a beat; then the fight's music, and Rivet
    const b = sim.boss;
    if (sim.cinema) {
      [0.4, 3.3, 6.9, 9.9, 11.6].forEach((at, i) => {
        if (b.t >= at && !said.has(`cine${i}`)) {
          said.add(`cine${i}`);
          dialogue.radio([MISSION9.cine[i]], true);
        }
      });
    } else if (said.has('cine0') && !said.has('cineEnd')) {
      said.add('cineEnd');
      sound.music('finalboss');
      dialogue.radio(MISSION9.afterCine, true);
    }
  }
  if (chapter === 'mission9' && sim.boss?.cull?.full?.stage === 'inside' && sim.boss.hp < FULL.lastThird / 2 && sim.boss.mode === 'idle') sayOnce('insideHalf', MISSION9.insideHalf);
  if (chapter === 'railyard' && sim.boss?.spline) {
    const b = sim.boss;
    if (sim.cinema) {
      // SPLINE's cinematic: it draws its infinity over the city, out from the roundhouse's open end and back
      [0.3, 2.4, 4.7].forEach((at, i) => {
        if (b.t >= at && !said.has(`scine${i}`)) {
          said.add(`scine${i}`);
          dialogue.radio([RAILYARD.intro[i]], true);
          sound.play('whoosh', { volume: 0.6, rate: 0.7 + i * 0.25 });
        }
      });
      if (b.t >= SPLINE.introTime - 0.4 && !said.has('scineMusic')) {
        said.add('scineMusic');
        sound.music(bossTheme());
      }
    } else if (said.has('scine0') && !said.has('scineEnd')) {
      said.add('scineEnd');
      dialogue.radio(RAILYARD.plan, true);
      hud.note('GET ON', "run off the end, onto a rail", 3, '#6fe8ff');
    }
  }
  if (chapter === 'vantage' && sim.boss?.penrose) {
    const b = sim.boss;
    if (sim.cinema) {
      // VANTAGE's cinematic: it builds itself, turning, a line to each bar
      [0.5, 2.0, 3.5].forEach((at, i) => {
        if (b.t >= at && !said.has(`vcine${i}`)) {
          said.add(`vcine${i}`);
          dialogue.radio([VANTAGE.intro[i]], true);
          sound.play('select', { volume: 0.6, rate: 0.6 + i * 0.2 });
        }
      });
      if (b.t >= PENROSE.introTime - 0.4 && !said.has('vcineMusic')) {
        said.add('vcineMusic');
        sound.music(bossTheme());
      }
    } else if (said.has('vcine0') && !said.has('vcineEnd')) {
      said.add('vcineEnd');
      dialogue.radio(VANTAGE.plan, true);
    }
    if (b.penrose!.act === 3 && b.mode !== 'dying' && b.mode !== 'dead' && !said.has('vhalf')) {
      said.add('vhalf');
      dialogue.radio(VANTAGE.half, true);
    }
    if (b.penrose!.marks.length && !said.has('vstrike')) {
      said.add('vstrike');
      dialogue.radio(VANTAGE.strike, true);
    }
  }
  if (chapter === 'walker' && sim.boss?.scale) {
    const b = sim.boss;
    if (sim.cinema) {
      // SCALE's cinematic: it grows itself up out of the paving, a line to each size
      [0.6, 2.4, 4.5].forEach((at, i) => {
        if (b.t >= at && !said.has(`scine${i}`)) {
          said.add(`scine${i}`);
          dialogue.radio([WALKER.intro[i]], true);
          view.shake = Math.max(view.shake, 0.12 + i * 0.1);
          sound.play('whoosh', { volume: 0.6, rate: 0.8 - i * 0.15 });
        }
      });
      if (b.t >= SCALE.introTime - 0.4 && !said.has('scineMusic')) {
        said.add('scineMusic');
        sound.music(bossTheme());
      }
    } else if (said.has('scine0') && !said.has('scineEnd')) {
      said.add('scineEnd');
      dialogue.radio(WALKER.plan, true);
      said.add('scalePlan');
    }
  }
  if (chapter === 'depthworks' && sim.boss?.depth) {
    const b = sim.boss;
    if (sim.cinema) {
      // DEPTH's cinematic: a line to each beat; the music once it's sorted you
      const c = DEPTH.cine;
      [0.6, c.eyeAt + 0.3, c.sortAt + 0.4].forEach((at, i) => {
        if (b.t >= at && !said.has(`dcine${i}`)) {
          said.add(`dcine${i}`);
          dialogue.radio([DEPTHWORKS.intro[i]], true);
        }
      });
      if (b.t >= c.sortAt && !said.has('dcineMusic')) {
        said.add('dcineMusic');
        sound.music(bossTheme());
      }
    } else if (said.has('dcine0') && !said.has('dcineEnd')) {
      said.add('dcineEnd');
      dialogue.radio(DEPTHWORKS.plan, true);
    }
  }
  if (chapter === 'mission8' && sim.boss?.mesh) {
    const b = sim.boss;
    if (sim.cinema) {
      // MESH's cinematic: a line to each beat; the music as it's whole
      const c = MESH.cine;
      [0.3, c.rise + 0.4, c.shapes + 1.2, c.talk].forEach((at, i) => {
        if (b.t >= at && !said.has(`mcine${i}`)) {
          said.add(`mcine${i}`);
          dialogue.radio([MISSION8.intro[i]], true);
        }
      });
      if (b.t >= c.talk && !said.has('mcineWhole')) {
        said.add('mcineWhole');
        sound.music(bossTheme());
      }
    } else if (said.has('mcine0') && !said.has('mcineEnd')) {
      said.add('mcineEnd');
      dialogue.radio(MISSION8.plan, true);
    }
  }
  if (chapter === 'mission7') {
    const b = sim.boss;
    if (b?.clip && sim.cinema) {
      // CLIP's cinematic: a line to each beat
      const C = CLIP.cine;
      [C.build[1] + 0.3, C.splitAt + 0.3, C.mergeAt + 0.3].forEach((at, i) => {
        if (b.t >= at && !said.has(`ccine${i}`)) {
          said.add(`ccine${i}`);
          dialogue.radio([MISSION7.intro[i]], true);
        }
      });
    } else if (said.has('ccine0') && !said.has('ccineEnd')) {
      said.add('ccineEnd');
      dialogue.radio(MISSION7.plan, true);
    }
    // The Clip Dash leaves a trail
    if (playing && sim.clipDash.t > 0) particles.burst({ x: sim.player.pos.x, y: sim.player.pos.y + 0.9, z: sim.player.pos.z }, ['#40ffd0', '#ff40c0'], 2, 1, 0.05, 0.25, 0);
  }
  if (chapter === 'mission5' && sim.boss?.fog) {
    // FOG's cinematic: its lines, one to a beat; the music comes in as it sinks, and Rivet points at the lanterns
    const b = sim.boss;
    if (sim.cinema) {
      [0.6, 3.0, FOG.cine.riseAt + 0.8, FOG.cine.riseAt + 2.4].forEach((at, i) => {
        if (b.t >= at && !said.has(`gcine${i}`)) {
          said.add(`gcine${i}`);
          dialogue.radio([MISSION5.intro[i]], true);
        }
      });
      if (b.t >= FOG.cine.sinkAt && !said.has('gcineSink')) {
        said.add('gcineSink');
        sound.music(bossTheme());
      }
    } else if (said.has('gcine0') && !said.has('gcineEnd')) {
      said.add('gcineEnd');
      dialogue.radio(MISSION5.relight, true);
    }
  }
  if (chapter === 'mission4') {
    const b = sim.boss;
    if (b?.ray && sim.cinema) {
      // RAY's cinematic: a line as it opens, as it comes in, as its line finds you
      const C = RAY.cine;
      [C.open[0] + 0.3, C.over[0] + 0.4, C.find[1] + 0.1].forEach((at, i) => {
        if (b.t >= at && !said.has(`ycine${i}`)) {
          said.add(`ycine${i}`);
          dialogue.radio([MISSION4.intro[i]], true);
        }
      });
      if (b.t >= C.fire && !said.has('ycineMusic')) {
        said.add('ycineMusic');
        sound.music(bossTheme());
      }
    } else if (said.has('ycine0') && !said.has('ycineEnd')) {
      said.add('ycineEnd');
      dialogue.radio(MISSION4.plan, true);
    }
  }
  if (chapter === 'mission2') {
    const b = sim.boss;
    if (b?.edge && sim.cinema) {
      // EDGE's cinematic: up on the roof, a line; one as he draws; he salutes
      const C = EDGE.cine;
      [0.6, C.draw[0], C.salute + 0.3].forEach((at, i) => {
        if (b.t >= at && !said.has(`ecine${i}`)) {
          said.add(`ecine${i}`);
          dialogue.radio([MISSION2.intro[i]], true);
        }
      });
      if (b.t >= 0.1 && !said.has('ecineCreak')) {
        said.add('ecineCreak');
        sound.play('wind', { volume: 0.6, rate: 0.6 });
      }
      if (b.t >= C.leap[0] && !said.has('ecineLeap')) {
        said.add('ecineLeap');
        sound.play('whoosh', { volume: 0.9, rate: 0.6 });
      }
      if (b.t >= C.draw[0] + 0.6 && !said.has('ecineDraw')) {
        // The blade, down out of the air: a sliver of the world's edge
        said.add('ecineDraw');
        particles.burst({ x: b.pos.x, y: b.pos.y + 3.2, z: b.pos.z }, ['#ff5a6a', '#ffffff', '#40ffd0'], 30, 4, 0.06, 0.6, -2);
        sound.play('glitch', { volume: 0.9, rate: 0.7 });
        sound.synth('clang', { volume: 0.7 });
      }
      if (b.t >= C.salute && !said.has('ecineMusic')) {
        said.add('ecineMusic');
        sound.music(bossTheme());
      }
    } else if (said.has('ecine0') && !said.has('ecineEnd')) {
      said.add('ecineEnd');
      dialogue.radio(MISSION2.plan, true);
    }
  }
}
