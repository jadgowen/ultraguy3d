// The HUD's gauges: what was just lost hangs on a moment then drains (as in Dark Souls), and the
// arcs' slices are where they should be.
import { describe, expect, it } from 'vitest';
import { CARD_READ, type Card, CardQueue, Ghost, ringSlice } from '../src/hud';

const DT = 1 / 60;

describe('what was just lost', () => {
  it('hangs on after a hit, then drains down to the value', () => {
    const g = new Ghost(28, 0.6, 0.5);
    g.update(28, 28, DT);
    g.hit();
    expect(g.update(20, 28, DT)).toBe(28);
    for (let t = 0; t < 0.5; t += DT) g.update(20, 28, DT);
    expect(g.ghost).toBe(28); // still holding
    for (let t = 0; t < 1.5; t += DT) g.update(20, 28, DT);
    expect(g.ghost).toBe(20); // drained, and no further
  });

  it('follows the value straight up when it rises (a refill, the intro filling)', () => {
    const g = new Ghost(5);
    expect(g.update(12, 28, DT)).toBe(12);
  });

  it('another hit while it hangs on starts the wait over', () => {
    const g = new Ghost(28, 0.6, 0.5);
    g.update(20, 28, DT);
    for (let t = 0; t < 0.5; t += DT) g.update(20, 28, DT);
    g.hit();
    for (let t = 0; t < 0.5; t += DT) g.update(15, 28, DT);
    expect(g.ghost).toBe(28);
  });
});

describe('the arcs', () => {
  it('a slice starts and ends on its radii, at its angles (the screen y flipped)', () => {
    const d = ringSlice(150, 150, 90, 100, 180, 90);
    const nums = d.match(/-?\d+(\.\d+)?/g)!.map(Number);
    // Starts on the outer radius, straight left
    expect(nums[0]).toBeCloseTo(50, 1);
    expect(nums[1]).toBeCloseTo(150, 1);
    // ...and goes round to straight up (screen y smaller)
    expect(nums[7]).toBeCloseTo(150, 1);
    expect(nums[8]).toBeCloseTo(50, 1);
  });
});

describe('the cards low on the screen', () => {
  const card = (title: string, seconds: number): Card => ({ title, sub: '', seconds, color: '#fff' });
  const run = (q: CardQueue, seconds: number) => {
    const shown: string[] = [];
    for (let t = 0; t < seconds; t += DT) {
      const s = q.tick(DT);
      if (s && s !== 'hide') shown.push(s.title);
    }
    return shown;
  };

  it("don't write over each other: one to read waits its turn, and the first stays up long enough to read", () => {
    const q = new CardQueue();
    expect(q.add(card('DEV NOTE', 6))?.title).toBe('DEV NOTE');
    expect(q.add(card('SPRING BOOTS', 6))).toBeNull(); // waits
    expect(run(q, CARD_READ - 0.1)).toEqual([]);
    expect(run(q, 0.2)).toEqual(['SPRING BOOTS']);
    expect(q.waiting.length).toBe(0);
  });

  it('a flash cuts in at once, then what it interrupted comes back', () => {
    const q = new CardQueue();
    q.add(card('MISSION 2', 4));
    run(q, 1);
    expect(q.add(card('PARRY!', 0.6))?.title).toBe('PARRY!');
    expect(run(q, 0.7)).toEqual(['MISSION 2']);
    // A flash after a flash just replaces it
    q.add(card('SOUND OFF', 1));
    run(q, 0.1);
    q.add(card('SOUND ON', 1));
    run(q, 0.1);
    expect(q.now?.title).toBe('SOUND ON');
  });

  it('the same title again refreshes it, and none pile up past four', () => {
    const q = new CardQueue();
    q.add(card('A', 5));
    expect(q.add(card('A', 5))?.title).toBe('A');
    for (const t of ['B', 'C', 'D', 'E', 'F', 'C']) q.add(card(t, 5));
    expect(q.waiting.map((c) => c.title)).toEqual(['C', 'D', 'E', 'F']);
    run(q, 20);
    expect(q.now).toBeNull();
  });
});
