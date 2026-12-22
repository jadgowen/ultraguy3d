// The music: every stage its own, every boss its own (in two phases), laid out as the generator wrote them.
import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { MUSIC, PHASED, REMADE, isPhased } from '../src/audio';
import { BOSS_THEMES, CHAPTERS, MISSIONS } from '../src/levels';

const file = (name: keyof typeof MUSIC) => `public/audio/${MUSIC[name]}.mp3`;

describe('the music', () => {
  it("a boss's track is laid out as scripts/music.mjs wrote it (scripts/music-phases.json)", () => {
    const json = JSON.parse(readFileSync('scripts/music-phases.json', 'utf8'));
    expect([...PHASED.fight]).toEqual(json.fight);
    expect([...PHASED.turn]).toEqual(json.turn);
    expect([...PHASED.last]).toEqual(json.last);
    expect(PHASED.fight[1]).toBe(PHASED.turn[0]);
    expect(PHASED.turn[1]).toBe(PHASED.last[0]);
  });

  it('every boss but CULL has its own theme, in two phases, and its file is there', () => {
    for (const m of MISSIONS) {
      const theme = BOSS_THEMES[m.id];
      if (m.id === 'mission9') {
        expect(theme).toBeUndefined(); // (CULL: finalboss)
        continue;
      }
      expect(theme, m.boss).toBeDefined();
      expect(isPhased(theme!)).toBe(true);
      expect(existsSync(file(theme!)), file(theme!)).toBe(true);
    }
    const themes = Object.values(BOSS_THEMES);
    expect(new Set(themes).size).toBe(themes.length);
  });

  it('every mission has music of its own (only the Hauler and the workshop share, being home)', () => {
    const missions = MISSIONS.map((m) => CHAPTERS[m.id].music);
    expect(new Set(missions).size).toBe(missions.length);
    for (const c of Object.values(CHAPTERS)) expect(existsSync(file(c.music)), file(c.music)).toBe(true);
  });

  it('has a brief written for every one that is to be remade', () => {
    const script = readFileSync('scripts/music.mjs', 'utf8');
    for (const n of Object.values(REMADE)) expect(script).toContain(`${n}: `);
  });
});
