// The band: plays the champions' tunes (src/game/score.ts) live, on instruments made here (no files). A few steps are
// written ahead of time, always, so nothing a frame does can make it stumble. When a champion goes down, so does the band:
// everything stops on one big major chord.
import { TUNES, notesAt, pitch, stepTime, type Note, type Tune, type TuneId, type Voice } from './game/score';

/** How far ahead it's written (s): well past the longest frame. */
const AHEAD = 0.28;
const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12);

export class Band {
  private readonly out: GainNode;
  private readonly room: ConvolverNode;
  private readonly noise: AudioBuffer;
  private tune: Tune | null = null;
  private n = 0;
  private at = 0;
  playing: TuneId | null = null;
  hot = false;

  constructor(private readonly ctx: BaseAudioContext, to: AudioNode, level = 1) {
    this.out = ctx.createGain();
    this.out.gain.value = level;
    // Squeezed a little, as a record is: it's got to stand up to the shooting
    const press = ctx.createDynamicsCompressor();
    press.threshold.value = -16;
    press.ratio.value = 4;
    press.attack.value = 0.004;
    press.release.value = 0.16;
    this.out.connect(press).connect(to);
    this.noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    // A room to play in
    const len = Math.floor(ctx.sampleRate * 1.5), ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const q = ir.getChannelData(c); for (let i = 0; i < len; i++) q[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3.2; }
    this.room = ctx.createConvolver();
    this.room.buffer = ir;
    const wet = ctx.createGain();
    wet.gain.value = 0.3;
    this.room.connect(wet).connect(this.out);
  }

  start(id: TuneId): void {
    this.tune = TUNES[id];
    this.playing = id;
    this.hot = false;
    this.n = 0;
    this.at = this.ctx.currentTime + 0.12;
    this.bus = this.ctx.createGain();
    this.bus.gain.value = this.tune.loud ?? 1;
    this.bus.connect(this.out);
    this.bus.connect(this.room);
  }
  private bus: GainNode | null = null;

  /** Off. `won`: with the last chord. */
  stop(won: boolean): void {
    const t = this.tune, now = this.ctx.currentTime;
    if (!t || !this.bus) return;
    this.bus.gain.setTargetAtTime(0, now, won ? 0.02 : 0.25);
    const old = this.bus;
    globalThis.setTimeout?.(() => old.disconnect(), 2500);
    this.tune = this.playing = null;
    this.bus = null;
    if (!won) return;
    const end = this.ctx.createGain();
    end.connect(this.out);
    end.connect(this.room);
    for (const [i, k] of [0, 12, 19, 24, 28, 31, 36].entries()) this.voice(i < 2 ? 'brass' : t.voice, t.root + k, now + 0.06 + i * 0.035, 1.6, 0.13, 0, end);
    this.hit('kick', now + 0.06, 1, end);
    this.hit('crash', now + 0.06, 1, end);
  }

  /** Call it every frame: writes what's next. (`until`: for writing the lot at once, when it's being recorded.) */
  tick(until = this.ctx.currentTime + AHEAD): void {
    const t = this.tune;
    if (!t || !this.bus) return;
    // (The page was away: it takes up from here, not from everything it missed)
    if (this.at < this.ctx.currentTime - 0.05) this.at = this.ctx.currentTime + 0.05;
    while (this.at < until) {
      const len = stepTime(t, this.n, this.hot);
      if (this.n % 128 === 0) this.hit('crash', this.at, 0.7, this.bus);
      for (const q of notesAt(t, this.n, this.hot)) this.play(t, q, this.at, len);
      this.at += len;
      this.n++;
    }
  }

  private play(t: Tune, q: Note, at: number, step: number): void {
    const bus = this.bus!;
    if (q.part === 'lead') {
      const pan = t.flicker ? (this.n % 4 < 2 ? -0.7 : 0.7) : 0;
      this.voice(t.voice, q.midi, at, q.len * step * 0.95, 0.15 * q.vel, pan, bus);
      if (t.flicker) this.voice(t.voice, q.midi + 0.18, at + step * 0.5, q.len * step * 0.6, 0.06 * q.vel, -pan, bus);
    } else if (q.part === 'arp') this.voice(t.arpVoice, q.midi, at, step * 0.9, 0.05 * q.vel, Math.sin(this.n * 0.8) * 0.5, bus);
    else if (q.part === 'bass') this.bass(q.midi, at, q.len * step * 0.9, 0.3 * q.vel, bus);
    else if (q.part === 'own') this.hit(t.sound, at, q.vel, bus, pitch(t, t.chords[Math.floor(this.n / 16) % t.chords.length]));
    else this.hit(q.part, at, q.vel, bus);
  }

  /** A shaped tone through a filter. */
  private osc(type: OscillatorType, f: number, at: number, len: number, peak: number, to: AudioNode, o: { attack?: number; hold?: number; cut?: number; cutTo?: number; bend?: number; pan?: number } = {}): OscillatorNode {
    const c = this.ctx, v = c.createOscillator(), g = c.createGain(), a = o.attack ?? 0.004;
    v.type = type;
    v.frequency.setValueAtTime(f, at);
    if (o.bend) v.frequency.exponentialRampToValueAtTime(Math.max(1, o.bend), at + len);
    g.gain.setValueAtTime(0.0001, at);
    g.gain.linearRampToValueAtTime(peak, at + a);
    if (o.hold) g.gain.setValueAtTime(peak * o.hold, at + Math.max(a, len * 0.75));
    g.gain.exponentialRampToValueAtTime(0.0001, at + Math.max(a + 0.01, len));
    let last: AudioNode = v;
    if (o.cut) {
      const f2 = c.createBiquadFilter();
      f2.type = 'lowpass';
      f2.frequency.setValueAtTime(o.cut, at);
      f2.frequency.exponentialRampToValueAtTime(o.cutTo ?? o.cut, at + len);
      last = last.connect(f2);
    }
    last = last.connect(g);
    if (o.pan) { const p = c.createStereoPanner(); p.pan.value = o.pan; last = last.connect(p); }
    last.connect(to);
    v.start(at);
    v.stop(at + len + 0.03);
    return v;
  }
  private hiss(type: BiquadFilterType, f0: number, f1: number, q: number, at: number, len: number, peak: number, to: AudioNode, attack = 0.002): void {
    const c = this.ctx, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.noise;
    f.type = type;
    f.Q.value = q;
    f.frequency.setValueAtTime(f0, at);
    f.frequency.exponentialRampToValueAtTime(f1, at + len);
    g.gain.setValueAtTime(0.0001, at);
    g.gain.linearRampToValueAtTime(peak, at + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, at + len);
    s.connect(f).connect(g).connect(to);
    s.start(at, Math.random() * 0.5, len + 0.05);
  }

  private voice(kind: Voice, midi: number, at: number, len: number, v: number, pan: number, to: AudioNode): void {
    const f = hz(midi);
    switch (kind) {
      case 'brass':
        // Three saws not quite together, opening up as they're blown
        for (const d of [-0.07, 0, 0.08]) this.osc('sawtooth', hz(midi + d), at, Math.max(0.16, len), v * 0.42, to, { attack: 0.03, hold: 0.8, cut: f * 2.2 + 300, cutTo: f * 5 + 500, pan: pan + d * 5 });
        break;
      case 'reed':
        this.osc('square', f, at, Math.max(0.14, len), v * 0.38, to, { attack: 0.015, hold: 0.8, cut: f * 4 + 400, pan });
        this.osc('sawtooth', hz(midi + 0.06), at, Math.max(0.14, len), v * 0.3, to, { attack: 0.02, hold: 0.8, cut: f * 5, pan });
        break;
      case 'pulse':
        this.osc('square', f, at, Math.max(0.1, len), v * 0.42, to, { hold: 0.6, cut: 5200, cutTo: 2400, pan });
        this.osc('square', f * 1.005, at, Math.max(0.1, len), v * 0.22, to, { hold: 0.6, cut: 3600, pan });
        break;
      case 'pluck':
        this.osc('sawtooth', f, at, 0.42, v * 0.75, to, { cut: f * 9 + 800, cutTo: f * 1.5, pan });
        this.osc('square', f * 2, at, 0.18, v * 0.18, to, { cut: 6000, cutTo: 1200, pan });
        break;
      case 'bell':
        for (const [k, a, d] of [[0.5, 0.35, 3.2], [1, 0.7, 2.6], [1.19, 0.28, 1.8], [2.01, 0.3, 1.2], [2.99, 0.14, 0.7], [4.1, 0.08, 0.4]]) this.osc('sine', f * k, at, d, v * a, to, { pan });
        break;
      case 'box':
        this.osc('sine', f, at, 1.1, v * 0.95, to, { pan });
        this.osc('sine', f * 4.01, at, 0.22, v * 0.22, to, { pan });
        this.osc('triangle', f * 2, at, 0.4, v * 0.2, to, { pan });
        break;
      case 'glass':
        this.osc('triangle', f, at, Math.max(0.5, len), v * 0.95, to, { attack: 0.006, pan });
        this.osc('sine', f * 2.76, at, 0.3, v * 0.2, to, { pan });
        break;
    }
  }
  private bass(midi: number, at: number, len: number, v: number, to: AudioNode): void {
    const f = hz(midi);
    this.osc('sine', f, at, Math.max(0.14, len), v, to, { hold: 0.8 });
    this.osc('sawtooth', f, at, Math.max(0.12, len), v * 0.5, to, { cut: 1100, cutTo: 240, hold: 0.7 });
  }

  private hit(kind: 'kick' | 'snare' | 'hat' | 'crash' | Tune['sound'], at: number, v: number, to: AudioNode, midi = 40): void {
    const f = hz(midi + 24);
    switch (kind) {
      case 'kick': this.osc('sine', 150, at, 0.3, 0.75 * v, to, { bend: 42 }); this.hiss('lowpass', 3000, 400, 1, at, 0.025, 0.25 * v, to); break;
      case 'snare': this.osc('triangle', 210, at, 0.12, 0.28 * v, to, { bend: 130 }); this.hiss('highpass', 1500, 2600, 0.7, at, 0.17, 0.34 * v, to); break;
      case 'hat': this.hiss('highpass', 7800, 9000, 1, at, v > 0.6 ? 0.05 : 0.03, 0.12 * v, to); break;
      case 'crash': this.hiss('highpass', 4200, 6000, 0.5, at, 1.3, 0.2 * v, to); break;
      case 'clank': for (const k of [1, 2.41, 3.9, 5.2]) this.osc('square', 340 * k, at, 0.34 / k + 0.06, 0.07 * v, to); this.hiss('bandpass', 2400, 1800, 3, at, 0.06, 0.3 * v, to); break;
      case 'snip': for (const d of [0, 0.045]) this.hiss('bandpass', d ? 6200 : 4300, d ? 7600 : 5200, 7, at + d, 0.05, 0.6 * v, to); this.osc('sine', 3100, at + 0.045, 0.1, 0.05 * v, to); break;
      case 'page': this.hiss('bandpass', 900, 3600, 1.2, at, 0.32, 0.3 * v, to, 0.14); break;
      case 'toll': this.voice('bell', midi + 12, at, 3, 0.26 * v, 0, to); break;
      case 'glitch': for (let i = 0; i < 4; i++) this.osc('square', 300 * (1 + ((i * 7) % 5)), at + i * 0.028, 0.026, 0.09 * v, to); break;
      case 'key': this.hiss('bandpass', 2100, 1700, 9, at, 0.045, 0.7 * v, to); this.osc('square', 880, at, 0.02, 0.05 * v, to); break;
      case 'tile': this.osc('sine', f * 4, at, 0.09, 0.2 * v, to, { bend: f * 3.6 }); this.hiss('bandpass', 1500, 1200, 5, at, 0.03, 0.4 * v, to); break;
      case 'whirr': this.hiss('bandpass', 500, 1900, 4, at, 0.42, 0.3 * v, to, 0.2); break;
      case 'thump': this.osc('sine', 96, at, 0.55, 0.9 * v, to, { bend: 28 }); this.hiss('lowpass', 1600, 160, 1, at, 0.24, 0.6 * v, to); break;
      case 'click': for (const d of [0, 0.06]) this.hiss('bandpass', 3400, 3000, 8, at + d, 0.014, 0.9 * v, to); break;
      case 'shield': for (const k of [1, 1.5, 2.76, 4.07]) this.osc('triangle', 196 * k, at, 0.8 / k, 0.13 * v, to); this.hiss('highpass', 2600, 4000, 1, at, 0.09, 0.22 * v, to); break;
      case 'bubble': this.osc('sine', 260 + Math.random() * 260, at, 0.13, 0.14 * v, to, { bend: 900 + Math.random() * 500 }); break;
    }
  }
}
