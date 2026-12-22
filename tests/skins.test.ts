// UltraGuy's suits at Rivet's bench (src/game/skins.ts), kept in the save; and the bench's upgrade lines,
// which say what the numbers really are.
import { describe, expect, it } from 'vitest';
import { LINE } from '../src/game/line';
import { TUNING } from '../src/game/player';
import { BLAST } from '../src/game/shots';
import { SHELL } from '../src/game/sim';
import { SKINS, SKIN_ORDER, skinState } from '../src/game/skins';
import { UPGRADE, UPGRADES } from '../src/game/upgrades';

describe('suits', () => {
  it('CLASSIC is free and always yours; the rest cost bolts, and each is a real colour pair', () => {
    expect(SKINS.classic.price).toBe(0);
    expect(skinState('classic', 0, [], 'midnight')).toBe('owned');
    expect(SKIN_ORDER.length).toBeGreaterThanOrEqual(10);
    for (const id of SKIN_ORDER) {
      const k = SKINS[id];
      for (const c of [k.main, k.light, k.pattern?.colour ?? '#000000']) expect(c).toMatch(/^#[0-9a-f]{6}$/i);
      if (k.earn) expect(skinState(id, 9999, [], 'classic')).toBe('locked'); // (won, never sold)
      else if (id !== 'classic') expect(k.price).toBeGreaterThan(0);
    }
  });

  it('a suit is bought once, then worn as often as you like', () => {
    expect(skinState('chrome', 10, [], 'classic')).toBe('short');
    expect(skinState('chrome', SKINS.chrome.price, [], 'classic')).toBe('ok');
    expect(skinState('chrome', 0, ['chrome'], 'classic')).toBe('owned');
    expect(skinState('chrome', 0, ['chrome'], 'chrome')).toBe('wearing');
  });

  it('the save keeps the suits bought and the one worn (and drops a worn one that was never bought)', async () => {
    const store = new Map<string, string>();
    Object.assign(globalThis, { localStorage: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v) } });
    const { loadSave, storeSave } = await import('../src/save');
    expect(loadSave().skin).toBe('classic');
    const save = loadSave();
    save.skins.push('hazard');
    save.skin = 'hazard';
    storeSave(save);
    expect(loadSave()).toMatchObject({ skins: ['hazard'], skin: 'hazard' });
    store.set('ultraguy3d.save', JSON.stringify({ skins: ['hazard', 'nonsense'], skin: 'gold' }));
    expect(loadSave()).toMatchObject({ skins: ['hazard'], skin: 'classic' });
  });
});

describe("the bench's lines say what the upgrades really do", () => {
  const jump = (v: number) => (v * v) / (2 * TUNING.gravity);
  it('every number in them is the real one', () => {
    expect(UPGRADES.chargeCoil.blurb).toContain(`${BLAST.cooldown / UPGRADE.chargeRate} seconds, not ${BLAST.cooldown}`);
    expect(UPGRADES.springCoils.blurb).toContain(`about ${Math.round(jump(UPGRADE.airJumpSpeed))} m up, not ${jump(TUNING.airJumpSpeed).toFixed(2)}`);
    expect(UPGRADES.aegisCells.blurb).toContain(`${UPGRADE.shellWait} seconds after a hit, not ${SHELL.wait}`);
    expect(UPGRADE.shellRefill / SHELL.refill).toBe(2); // ("twice as fast")
    expect(UPGRADES.longLine.blurb).toContain(`${UPGRADE.lineRange} m, not ${LINE.range}: ${Math.round((UPGRADE.lineRange / LINE.range - 1) * 100)}% further`);
    expect(UPGRADE.plating).toBe(0.75); // ("a quarter less")
    expect(UPGRADES.pipMagnet.blurb).toContain(`${UPGRADE.magnetRange} m`);
  });
});
