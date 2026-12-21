// The keyboard's bindings: defaults, rebinding (a key moves, it isn't shared), clearing, and old saves.
import { describe, expect, it } from 'vitest';
import { ACTIONS, DEFAULT_KEYS, DEFAULT_PAD, actionOf, bind, cleanKeys, defaultKeys, keyName, keysFor, unbind } from '../src/keys';
import { clean } from '../src/settings';

describe('key bindings', () => {
  it('starts with every action, and no key on two actions', () => {
    const k = defaultKeys();
    expect(Object.keys(k).sort()).toEqual(ACTIONS.map((a) => a.id).sort());
    const all = Object.values(k).flat();
    expect(new Set(all).size).toBe(all.length);
    expect(actionOf(k, 'KeyR')).toBe('blade');
    expect(actionOf(k, 'KeyG')).toBe('line');
  });

  it("a key bound somewhere new leaves where it was, and says where from", () => {
    const k = defaultKeys();
    expect(bind(k, 'blade', 0, 'KeyF')).toBe('blast');
    expect(k.blade).toEqual(['KeyF']);
    expect(k.blast).toEqual([]);
    expect(k.fire).toEqual(['KeyJ']);
    expect(actionOf(k, 'KeyR')).toBe(null); // R isn't on anything now
  });

  it('a second key, and clearing one', () => {
    const k = defaultKeys();
    bind(k, 'line', 1, 'KeyT');
    expect(k.line).toEqual(['KeyG', 'KeyT']);
    unbind(k, 'line', 0);
    expect(k.line).toEqual(['KeyT']);
  });

  it("Esc can't be bound; the number keys can (they don't pick weapons any more)", () => {
    const k = defaultKeys();
    expect(bind(k, 'jump', 0, 'Escape')).toBe(null);
    expect(k.jump).toEqual(['Space']);
    bind(k, 'jump', 1, 'Digit3');
    expect(k.jump).toEqual(['Space', 'Digit3']);
  });

  it('aim is held on Tab (and the pad LT); saved bindings from before it get it, the weapon wheel and switching gone', () => {
    expect(DEFAULT_KEYS.aim).toEqual(['Tab']);
    expect(DEFAULT_PAD.aim).toEqual(['LT']);
    const old = clean({ keys: { ...DEFAULT_KEYS, aim: undefined, wheel: ['Tab'], prevWeapon: ['KeyQ'], nextWeapon: [] } });
    expect(old.keys.aim).toEqual(['Tab']);
    expect('wheel' in old.keys || 'prevWeapon' in old.keys).toBe(false);
    const oldPad = clean({ pad: { ...DEFAULT_PAD, aim: undefined, wheel: ['LT'], prevWeapon: ['LEFT'], nextWeapon: ['RIGHT'] } });
    expect(oldPad.pad.aim).toEqual(['LT']);
    expect(Object.values(oldPad.pad).flat()).not.toContain('LEFT');
  });

  it('old or broken settings get the defaults; duplicates are dropped', () => {
    expect(clean({}).keys).toEqual(DEFAULT_KEYS);
    const k = cleanKeys({ jump: ['KeyK'], fire: ['KeyK', 'KeyJ'], blade: 'nope' });
    expect(k.jump).toEqual(['KeyK']);
    expect(k.fire).toEqual(['KeyJ']);
    expect(k.blade).toEqual(['KeyR']);
  });

  it("an old save (F and pad X on FIRE) gets the Ultra Blast's own button, taken off FIRE", async () => {
    const { cleanPad } = await import('../src/keys');
    const k = cleanKeys({ fire: ['KeyJ', 'KeyF'], jump: ['Space'] });
    expect(k.fire).toEqual(['KeyJ']);
    expect(k.blast).toEqual(['KeyF']);
    const p = cleanPad({ fire: ['RT', 'X'], jump: ['A'] });
    expect(p.fire).toEqual(['RT']);
    expect(p.blast).toEqual(['X']);
    expect(cleanKeys({ fire: ['KeyJ'], blast: [] }).blast).toEqual([]); // cleared on purpose: stays cleared
  });

  it('names keys the way players know them', () => {
    expect(keyName('KeyW')).toBe('W');
    expect(keyName('ShiftLeft')).toBe('L SHIFT');
    expect(keyName('Space')).toBe('SPACE');
    expect(keysFor(defaultKeys(), 'forward')).toBe('W / ↑');
    expect(keysFor(defaultKeys(), 'aim')).toBe('TAB');
    expect(keysFor({ ...defaultKeys(), aim: [] }, 'aim')).toBe('—');
  });
});

describe('pad bindings', () => {
  it('start like the old layout, and a button moves when bound elsewhere', async () => {
    const { bindPad, cleanPad, defaultPad, padKindOf, padName } = await import('../src/keys');
    const p = defaultPad();
    expect(p.jump).toEqual(['A']);
    expect(p.blade).toEqual(['RB']);
    expect(bindPad(p, 'jump', 0, 'RB')).toBe('blade');
    expect(p.jump).toEqual(['RB']);
    expect(p.blade).toEqual([]);
    expect(bindPad(p, 'fire', 0, 'START')).toBe(null); // START always pauses
    expect(p.fire).toEqual(['RT']);
    expect(p.blast).toEqual(['X']);
    expect(cleanPad({ jump: ['NOPE', 'Y'] }).jump).toEqual(['Y']);
    expect(cleanPad({ jump: ['NOPE', 'Y'] }).use).toEqual([]); // Y went to jump first
    expect(padKindOf('DualSense Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)')).toBe('playstation');
    expect(padKindOf('Xbox Wireless Controller')).toBe('xbox');
    expect(padName('A', 'playstation')).toBe('✕ CROSS');
    expect(padName('RT', 'playstation')).toBe('R2');
    expect(padName('RT', 'xbox')).toBe('RT');
  });

  it('the reader reports what is held, for bound actions', async () => {
    const { BTN, PadReader } = await import('../src/gamepad');
    const buttons = Array.from({ length: 17 }, (_, i) => ({ pressed: i === BTN.RB, value: i === BTN.RB ? 1 : 0 }));
    const f = new PadReader().read({ connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons }, 1 / 60);
    expect(f.held.has('RB')).toBe(true);
    expect(f.pressed.has('RB')).toBe(true);
  });
});
