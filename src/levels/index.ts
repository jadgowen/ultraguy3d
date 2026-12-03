// The stages, and where each sits on the stage select (a 3x3 grid like the 2D game's, with you in
// the middle). Bosses not in the 3D game yet have their place, marked COMING SOON.
import type { BossKind } from '../game/boss';
import type { Level } from '../game/level';
import { MISSION1 } from './mission1';
import { MISSION2 } from './mission2';
import { MISSION3 } from './mission3';
import { MISSION4 } from './mission4';
import { MISSION5 } from './mission5';
import { MISSION6 } from './mission6';
import { MISSION7 } from './mission7';
import { MISSION8 } from './mission8';
import { MISSION9 } from './mission9';
import { HOMECOMING } from './homecoming';
import { HAULER } from './hauler';
import { PROLOGUE } from './prologue';
import { STAGE1 } from './stage1';
import { STAGE2 } from './stage2';
import { WORKSHOP } from './workshop';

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

/** The 2D game's other bosses, waiting for their 3D stages. */
export const COMING: { bossName: string; slot: number; colour: string }[] = [
  { bossName: 'ANVIL', slot: 1, colour: '#c0603a' },
  { bossName: 'MAGMA', slot: 3, colour: '#ff5a3c' },
  { bossName: 'MANTIS', slot: 5, colour: '#e07ab0' },
  { bossName: 'FROSTLINE', slot: 6, colour: '#bff0ff' },
  { bossName: 'GALE', slot: 7, colour: '#d8fff0' },
  { bossName: 'SCRAP', slot: 8, colour: '#9aa3ad' },
];

/** The story, in order (docs/story.md). */
export type Chapter = 'prologue' | 'hub' | 'mission1' | 'mission2' | 'homecoming' | 'hauler' | 'mission3' | 'mission4' | 'mission5' | 'mission6' | 'mission7' | 'mission8' | 'mission9';

export interface StoryStage {
  id: Chapter;
  level: Level;
  music: 'prologue' | 'hub' | 'chase' | 'foundry' | 'memories' | 'reef' | 'climb' | 'marsh' | 'fortress' | 'edge' | 'backface';
}

export const CHAPTERS: Record<Chapter, StoryStage> = {
  prologue: { id: 'prologue', level: PROLOGUE, music: 'prologue' },
  hub: { id: 'hub', level: WORKSHOP, music: 'hub' },
  mission1: { id: 'mission1', level: MISSION1, music: 'chase' },
  mission2: { id: 'mission2', level: MISSION2, music: 'foundry' },
  homecoming: { id: 'homecoming', level: HOMECOMING, music: 'memories' },
  hauler: { id: 'hauler', level: HAULER, music: 'hub' },
  mission3: { id: 'mission3', level: MISSION3, music: 'reef' },
  mission4: { id: 'mission4', level: MISSION4, music: 'climb' },
  mission5: { id: 'mission5', level: MISSION5, music: 'marsh' },
  mission6: { id: 'mission6', level: MISSION6, music: 'fortress' },
  mission7: { id: 'mission7', level: MISSION7, music: 'edge' },
  mission8: { id: 'mission8', level: MISSION8, music: 'backface' },
  mission9: { id: 'mission9', level: MISSION9, music: 'backface' },
};

/** The nine missions, for playing again from the Hauler's table once CULL is beaten (a 3x3 grid, in order). */
export const MISSIONS: { id: Chapter; boss: string; colour: string }[] = [
  { id: 'mission1', boss: 'VERTEX', colour: '#c8f040' },
  { id: 'mission2', boss: 'EDGE', colour: '#ff5a6a' },
  { id: 'mission3', boss: 'FACE', colour: '#5fe0ff' },
  { id: 'mission4', boss: 'RAY', colour: '#ffcf3a' },
  { id: 'mission5', boss: 'FOG', colour: '#b8f0d8' },
  { id: 'mission6', boss: 'NORMAL', colour: '#b080ff' },
  { id: 'mission7', boss: 'CLIP', colour: '#40ffd0' },
  { id: 'mission8', boss: 'MESH', colour: '#d8dcff' },
  { id: 'mission9', boss: 'CULL', colour: '#ffffff' },
];
