// The keyboard's bindings: defaults, rebinding (a key moves, it isn't shared), clearing, and old saves.
import { describe, expect, it } from 'vitest';
import { ACTIONS, DEFAULT_KEYS, actionOf, bind, cleanKeys, defaultKeys, keyName, keysFor, unbind } from '../src/keys';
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
    expect(bind(k, 'blade', 0, 'KeyF')).toBe('fire');
    expect(k.blade).toEqual(['KeyF']);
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

  it("Esc and the number keys can't be bound", () => {
    const k = defaultKeys();
    expect(bind(k, 'jump', 0, 'Escape')).toBe(null);
    bind(k, 'jump', 0, 'Digit3');
    expect(k.jump).toEqual(['Space']);
  });

  it('old or broken settings get the defaults; duplicates are dropped', () => {
    expect(clean({}).keys).toEqual(DEFAULT_KEYS);
    const k = cleanKeys({ jump: ['KeyK'], fire: ['KeyK', 'KeyJ'], blade: 'nope' });
    expect(k.jump).toEqual(['KeyK']);
    expect(k.fire).toEqual(['KeyJ']);
    expect(k.blade).toEqual(['KeyR']);
  });

  it('names keys the way players know them', () => {
    expect(keyName('KeyW')).toBe('W');
    expect(keyName('ShiftLeft')).toBe('L SHIFT');
    expect(keyName('Space')).toBe('SPACE');
    expect(keysFor(defaultKeys(), 'forward')).toBe('W / ↑');
    expect(keysFor(defaultKeys(), 'nextWeapon')).toBe('—');
  });
});
