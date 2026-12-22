// What a place sounds like when nothing's happening: wind up on the roofs, frogs in the marsh, a clock in the library, the
// sea. Made here (no files), very quiet, and under everything. Each place has a bed (noise through filters that wander),
// a hum or two, and the odd call from somewhere off to one side.
import type { Chapter } from './levels';

interface Air { type: BiquadFilterType; f: number; q: number; gain: number; /** How far it wanders (0..1), and how slowly (Hz). */ sway: number; rate: number }
export type Call = 'gull' | 'frog' | 'cricket' | 'drip' | 'creak' | 'tick' | 'bleep' | 'horn' | 'bird' | 'whale' | 'clunk' | 'ping' | 'chime';
interface Bed { air: Air[]; hum?: { f: number; gain: number; type?: OscillatorType }[]; calls?: { what: Call; every: [number, number]; gain: number }[] }

const wind = (gain: number, f = 420): Air => ({ type: 'bandpass', f, q: 0.8, gain, sway: 0.5, rate: 0.09 });
const sea = (gain: number): Air => ({ type: 'lowpass', f: 700, q: 0.4, gain, sway: 0.75, rate: 0.12 });
const room = (gain: number): Air => ({ type: 'lowpass', f: 180, q: 0.5, gain, sway: 0.15, rate: 0.05 });

export const PLACES: Partial<Record<Chapter, Bed>> = {
  prologue: { air: [wind(0.05)], calls: [{ what: 'bird', every: [3, 8], gain: 0.05 }] },
  hub: { air: [room(0.14)], hum: [{ f: 60, gain: 0.012 }], calls: [{ what: 'clunk', every: [6, 15], gain: 0.05 }] },
  mission1: { air: [wind(0.11, 520), room(0.08)], calls: [{ what: 'horn', every: [9, 22], gain: 0.02 }, { what: 'bird', every: [7, 18], gain: 0.03 }] },
  mission2: { air: [wind(0.06), room(0.1)], hum: [{ f: 98, gain: 0.006, type: 'sawtooth' }], calls: [{ what: 'clunk', every: [4, 10], gain: 0.05 }] },
  homecoming: { air: [wind(0.12, 300)], calls: [{ what: 'creak', every: [6, 14], gain: 0.05 }] },
  hauler: { air: [sea(0.16)], calls: [{ what: 'gull', every: [7, 18], gain: 0.035 }, { what: 'chime', every: [8, 20], gain: 0.02 }] },
  mission3: { air: [room(0.22), { type: 'bandpass', f: 240, q: 2, gain: 0.1, sway: 0.4, rate: 0.07 }], calls: [{ what: 'drip', every: [2, 6], gain: 0.05 }, { what: 'whale', every: [14, 30], gain: 0.05 }] },
  mission4: { air: [room(0.12), wind(0.03, 900)], calls: [{ what: 'tick', every: [1, 1], gain: 0.03 }, { what: 'creak', every: [8, 20], gain: 0.045 }] },
  mission5: { air: [wind(0.06, 260), sea(0.05)], calls: [{ what: 'frog', every: [1.5, 5], gain: 0.05 }, { what: 'cricket', every: [0.8, 2.2], gain: 0.014 }] },
  mission6: { air: [room(0.16), wind(0.05, 180)], calls: [{ what: 'creak', every: [4, 11], gain: 0.06 }] },
  walker: { air: [wind(0.05)], calls: [{ what: 'bird', every: [2, 6], gain: 0.03 }, { what: 'horn', every: [10, 24], gain: 0.012 }] },
  mission7: { air: [wind(0.14, 240)], hum: [{ f: 55, gain: 0.01 }], calls: [{ what: 'ping', every: [5, 13], gain: 0.03 }] },
  vantage: { air: [wind(0.05, 800)], calls: [{ what: 'chime', every: [3, 9], gain: 0.035 }] },
  railyard: { air: [wind(0.16, 640)], hum: [{ f: 100, gain: 0.006, type: 'sawtooth' }], calls: [{ what: 'horn', every: [12, 28], gain: 0.02 }] },
  depthworks: { air: [room(0.18)], hum: [{ f: 73, gain: 0.014 }, { f: 110.4, gain: 0.006 }], calls: [{ what: 'clunk', every: [3, 8], gain: 0.07 }, { what: 'bleep', every: [6, 14], gain: 0.015 }] },
  mission8: { air: [wind(0.07, 160)], hum: [{ f: 41, gain: 0.03 }], calls: [{ what: 'ping', every: [4, 10], gain: 0.045 }] },
  mission9: { air: [room(0.1)], hum: [{ f: 50, gain: 0.016 }], calls: [{ what: 'tick', every: [1, 1], gain: 0.022 }, { what: 'bleep', every: [9, 20], gain: 0.012 }] },
  sketchbook: { air: [room(0.06), sea(0.03)], calls: [{ what: 'gull', every: [12, 30], gain: 0.012 }] },
  finish: { air: [wind(0.05, 600)], calls: [{ what: 'bird', every: [6, 14], gain: 0.02 }] },
};

export class Ambience {
  private readonly out: GainNode;
  private live: { gain: GainNode; stop: () => void; bed: Bed; next: number[] } | null = null;
  private place: Chapter | null = null;

  constructor(private readonly ctx: AudioContext, to: AudioNode, private readonly noise: AudioBuffer) {
    this.out = ctx.createGain();
    this.out.connect(to);
  }

  /** Somewhere else (null: nowhere). */
  go(place: Chapter | null): void {
    if (place === this.place) return;
    this.place = place;
    const c = this.ctx, now = c.currentTime;
    if (this.live) {
      const old = this.live;
      old.gain.gain.setTargetAtTime(0, now, 0.4);
      globalThis.setTimeout(old.stop, 2500);
      this.live = null;
    }
    const bed = place && PLACES[place];
    if (!bed) return;
    const gain = c.createGain(), nodes: AudioScheduledSourceNode[] = [];
    gain.gain.value = 0;
    gain.gain.setTargetAtTime(1, now, 1.2);
    gain.connect(this.out);
    for (const a of bed.air) {
      const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), lfo = c.createOscillator(), depth = c.createGain(), much = c.createGain();
      s.buffer = this.noise;
      s.loop = true;
      f.type = a.type;
      f.frequency.value = a.f;
      f.Q.value = a.q;
      g.gain.value = a.gain;
      lfo.frequency.value = a.rate;
      depth.gain.value = a.f * a.sway * 0.5;
      much.gain.value = a.gain * a.sway * 0.6;
      lfo.connect(depth).connect(f.frequency);
      lfo.connect(much).connect(g.gain);
      s.connect(f).connect(g).connect(gain);
      s.start(now, Math.random());
      lfo.start(now);
      nodes.push(s, lfo);
    }
    for (const h of bed.hum ?? []) {
      const o = c.createOscillator(), g = c.createGain();
      o.type = h.type ?? 'sine';
      o.frequency.value = h.f;
      g.gain.value = h.gain;
      o.connect(g).connect(gain);
      o.start(now);
      nodes.push(o);
    }
    this.live = { gain, bed, next: (bed.calls ?? []).map((q) => now + q.every[0] + Math.random() * q.every[1]), stop: () => { for (const n of nodes) n.stop(); gain.disconnect(); } };
  }

  /** Each frame. `level`: how much of it there is (fights, and talk, push it down). */
  tick(level: number): void {
    const l = this.live, now = this.ctx.currentTime;
    this.out.gain.setTargetAtTime(level, now, 0.3);
    if (!l) return;
    (l.bed.calls ?? []).forEach((q, i) => {
      if (now < l.next[i]) return;
      l.next[i] = now + q.every[0] + Math.random() * (q.every[1] - q.every[0]);
      if (level > 0.2) this.call(q.what, q.gain, l.gain);
    });
  }

  private call(what: Call, v: number, to: AudioNode): void {
    const c = this.ctx, now = c.currentTime, pan = c.createStereoPanner(), r = 0.9 + Math.random() * 0.2;
    pan.pan.value = what === 'tick' ? 0.2 : Math.random() * 1.8 - 0.9;
    pan.connect(to);
    const tone = (type: OscillatorType, f0: number, f1: number, len: number, peak: number, at = 0, attack = 0.01) => {
      const o = c.createOscillator(), g = c.createGain();
      o.type = type;
      o.frequency.setValueAtTime(f0 * r, now + at);
      o.frequency.exponentialRampToValueAtTime(f1 * r, now + at + len);
      g.gain.setValueAtTime(0.0001, now + at);
      g.gain.linearRampToValueAtTime(peak * v, now + at + attack);
      g.gain.exponentialRampToValueAtTime(0.0001, now + at + len);
      o.connect(g).connect(pan);
      o.start(now + at);
      o.stop(now + at + len + 0.02);
    };
    const puff = (f: number, q: number, len: number, peak: number, at = 0) => {
      const s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain();
      s.buffer = this.noise;
      b.type = 'bandpass';
      b.frequency.value = f * r;
      b.Q.value = q;
      g.gain.setValueAtTime(peak * v, now + at);
      g.gain.exponentialRampToValueAtTime(0.0001, now + at + len);
      s.connect(b).connect(g).connect(pan);
      s.start(now + at, Math.random() * 0.5, len);
    };
    switch (what) {
      case 'gull': for (let i = 0; i < 3; i++) tone('triangle', 1250, 820, 0.26, 1 - i * 0.25, i * 0.32, 0.05); break;
      case 'bird': { const n = 2 + Math.floor(Math.random() * 3), f = 2300 + Math.random() * 1400; for (let i = 0; i < n; i++) tone('sine', f, f * (i % 2 ? 1.3 : 0.8), 0.09, 1, i * 0.13); break; }
      case 'frog': for (let i = 0; i < 2 + Math.random() * 3; i++) tone('sawtooth', 130, 95, 0.1, 0.7, i * 0.19, 0.02); break;
      case 'cricket': for (let i = 0; i < 5; i++) tone('sine', 4300, 4350, 0.035, 1, i * 0.055); break;
      case 'drip': tone('sine', 700, 1700, 0.07, 1); tone('sine', 1100, 2300, 0.05, 0.5, 0.11); break;
      case 'creak': for (let i = 0; i < 7; i++) puff(520 + i * 45, 14, 0.05, 2.4, i * 0.06 + Math.random() * 0.02); break;
      case 'tick': puff(2600, 12, 0.02, 2.6); puff(1900, 12, 0.02, 2, 0.5); break;
      case 'bleep': tone('square', 1046, 1046, 0.07, 1); tone('square', 1568, 1568, 0.09, 1, 0.1); break;
      case 'horn': for (const f of [311, 370]) tone('sawtooth', f, f * 0.99, 0.5, 0.6, 0, 0.05); break;
      case 'whale': tone('sine', 190, 95, 2.6, 1, 0, 0.7); tone('sine', 285, 170, 1.9, 0.3, 0.9, 0.6); break;
      case 'clunk': puff(240, 3, 0.16, 2.6); puff(900, 7, 0.07, 1.2, 0.05); break;
      case 'ping': tone('sine', 1760, 1750, 1.8, 0.7); tone('sine', 2637, 2630, 1.1, 0.25, 0.04); break;
      case 'chime': for (let i = 0; i < 4; i++) { const f = [1318, 1568, 1760, 2093, 2349][Math.floor(Math.random() * 5)]; tone('sine', f, f * 0.998, 1.2, 0.6, i * 0.16, 0.005); }; break;
    }
    globalThis.setTimeout(() => pan.disconnect(), 4500);
  }
}
