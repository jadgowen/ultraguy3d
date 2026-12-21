// The stages, and where each sits on the stage select (a 3x3 grid like the 2D game's, with you in
// the middle). The 2D game's other bosses stay retired (docs/story.md): their places are empty.
import type { MusicName } from '../audio';
import type { BossKind } from '../game/boss';
import type { Level } from '../game/level';
import { MISSION1 } from './mission1';
import { MISSION2 } from './mission2';
import { MISSION3 } from './mission3';
import { MISSION4 } from './mission4';
import { MISSION5 } from './mission5';
import { MISSION6 } from './mission6';
import { MISSION7 } from './mission7';
import { MISSION8_DEPTH } from './depthworks';
import { MISSION8 } from './mission8';
import { MISSION9 } from './mission9';
import { WALKER_LEVEL } from './walker';
import { VANTAGE_LEVEL } from './vantage';
import { NIGHTLINE_LEVEL } from './nightline';
import { HOMECOMING } from './homecoming';
import { SORTIE_LEVEL } from './sortie';
import { HAULER } from './hauler';
import { PROLOGUE } from './prologue';
import { STAGE1 } from './stage1';
import { STAGE2 } from './stage2';
import { WORKSHOP } from './workshop';
import { MINIBOSSES } from './minibosses';
import { eyeSpawns } from '../game/miniboss';

export interface StageInfo {
  id: string;
  boss: BossKind;
  bossName: string;
  level: Level;
  /** Key of the stage's music (see MUSIC in src/audio.ts). */
  music: 'stage' | 'reef';
  /** 0..8, left to right, top to bottom; 4 is the middle. */
  slot: number;
  colour: string;
}

export const STAGES: StageInfo[] = [
  { id: 'powerplant', boss: 'volt', bossName: 'VOLT', level: STAGE1, music: 'stage', slot: 0, colour: '#f8e040' },
  { id: 'reef', boss: 'tide', bossName: 'TIDE', level: STAGE2, music: 'reef', slot: 2, colour: '#2aa8c0' },
];

/** The story, in order (docs/story.md). */
export type Chapter = 'prologue' | 'hub' | 'mission1' | 'mission2' | 'homecoming' | 'hauler' | 'mission3' | 'mission4' | 'mission5' | 'mission6' | 'mission7' | 'depthworks' | 'mission8' | 'sortie' | 'mission9' | 'walker' | 'vantage' | 'railyard';

export interface StoryStage {
  id: Chapter;
  level: Level;
  music: 'prologue' | 'hub' | 'chase' | 'foundry' | 'memories' | 'reef' | 'climb' | 'marsh' | 'fortress' | 'edge' | 'backface' | 'walker' | 'railyard' | 'vantage' | 'depthworks' | 'sortie' | 'cullwalk';
}

/** A stage with its miniboss (src/levels/minibosses.ts). (A copy: the stage itself, as tests load it, has none.) */
function withMini(level: Level, id: string): Level {
  const m = MINIBOSSES[id];
  // (A wall's eyes are the stage's own machines: placed, so they're back when you go down)
  return m ? { ...level, miniboss: m, enemies: [...level.enemies, ...eyeSpawns(m)] } : level;
}

export const CHAPTERS: Record<Chapter, StoryStage> = {
  prologue: { id: 'prologue', level: PROLOGUE, music: 'prologue' },
  hub: { id: 'hub', level: WORKSHOP, music: 'hub' },
  mission1: { id: 'mission1', level: withMini(MISSION1, 'mission1'), music: 'chase' },
  mission2: { id: 'mission2', level: withMini(MISSION2, 'mission2'), music: 'foundry' },
  homecoming: { id: 'homecoming', level: HOMECOMING, music: 'memories' },
  hauler: { id: 'hauler', level: HAULER, music: 'hub' },
  mission3: { id: 'mission3', level: withMini(MISSION3, 'mission3'), music: 'reef' },
  mission4: { id: 'mission4', level: withMini(MISSION4, 'mission4'), music: 'climb' },
  mission5: { id: 'mission5', level: withMini(MISSION5, 'mission5'), music: 'marsh' },
  mission6: { id: 'mission6', level: withMini(MISSION6, 'mission6'), music: 'fortress' },
  mission7: { id: 'mission7', level: withMini(MISSION7, 'mission7'), music: 'edge' },
  walker: { id: 'walker', level: withMini(WALKER_LEVEL, 'walker'), music: 'walker' },
  vantage: { id: 'vantage', level: withMini(VANTAGE_LEVEL, 'vantage'), music: 'vantage' },
  railyard: { id: 'railyard', level: NIGHTLINE_LEVEL, music: 'railyard' }, // (the night line: src/levels/nightline.ts)
  depthworks: { id: 'depthworks', level: MISSION8_DEPTH, music: 'depthworks' },
  mission8: { id: 'mission8', level: withMini(MISSION8, 'mission8'), music: 'backface' },
  sortie: { id: 'sortie', level: SORTIE_LEVEL, music: 'sortie' },
  mission9: { id: 'mission9', level: withMini(MISSION9, 'mission9'), music: 'cullwalk' },
};

/** Each mission's boss's own music (two phases: src/audio.ts PHASED). CULL's is its own thing (finalboss). */
export const BOSS_THEMES: Partial<Record<Chapter, Extract<MusicName, `boss_${string}`>>> = {
  mission1: 'boss_vertex',
  mission2: 'boss_edge',
  mission3: 'boss_face',
  depthworks: 'boss_depth',
  mission4: 'boss_ray',
  railyard: 'boss_spline',
  mission5: 'boss_fog',
  mission6: 'boss_normal',
  walker: 'boss_scale',
  mission7: 'boss_clip',
  vantage: 'boss_vantage',
  mission8: 'boss_mesh',
  sortie: 'boss_skybox',
};

/** The eleven missions, for playing again from the Hauler's table once CULL is beaten (in order; the flight's tenth). */
export const MISSIONS: { id: Chapter; boss: string; colour: string }[] = [
  { id: 'mission1', boss: 'VERTEX', colour: '#c8f040' },
  { id: 'mission2', boss: 'EDGE', colour: '#ff5a6a' },
  { id: 'mission3', boss: 'FACE', colour: '#5fe0ff' },
  { id: 'depthworks', boss: 'DEPTH', colour: '#9adfff' },
  { id: 'mission4', boss: 'RAY', colour: '#ffcf3a' },
  { id: 'railyard', boss: 'SPLINE', colour: '#7af0ff' },
  { id: 'mission5', boss: 'FOG', colour: '#b8f0d8' },
  { id: 'mission6', boss: 'NORMAL', colour: '#b080ff' },
  { id: 'walker', boss: 'SCALE', colour: '#ff8a3a' },
  { id: 'mission7', boss: 'CLIP', colour: '#40ffd0' },
  { id: 'vantage', boss: 'VANTAGE', colour: '#f4b8d8' },
  { id: 'mission8', boss: 'MESH', colour: '#d8dcff' },
  { id: 'sortie', boss: 'SKYBOX', colour: '#8cc8ff' },
  { id: 'mission9', boss: 'CULL', colour: '#ffffff' },
];
