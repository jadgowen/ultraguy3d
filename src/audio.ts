// Sound: music and effects generated for the 2D game (ElevenLabs, in its art/audio.mjs), loaded
// from public/audio, plus a synthesized hum for the charge shot. Web Audio only starts after a
// click, so start() is called from the click that starts play. M toggles sound.
import type { Vec3 } from './game/collision';

const SFX = [
  'shoot', 'chargeShot', 'hit', 'weakHit', 'deflect', 'enemyDie', 'hurt', 'die', 'pickup', 'enemyShot',
  'zap', 'checkpoint', 'door', 'ready', 'jump', 'land', 'explode', 'select', 'whoosh', 'splash', 'bubble',
  'crumble', 'punch', 'punchBlock', 'pip_chirp', 'pip_startle', 'wind', 'glitch',
] as const;
export type SfxName = (typeof SFX)[number];

const MUSIC = { title: 'music_title', stage: 'music_powerplant', reef: 'music_reef', boss: 'music_boss', victory: 'music_jingle_victory', prologue: 'music_intro', hub: 'music_shop', chase: 'music_chase', foundry: 'music_foundry', memories: 'music_memories', climb: 'music_climb', marsh: 'music_canopy', fortress: 'music_fortress', edge: 'music_shooter', backface: 'music_dungeon', finalboss: 'music_finalboss', cullrise: 'music_cullrise', ending: 'music_ending' } as const;
export type MusicName = keyof typeof MUSIC;

const MUTE_KEY = 'ultraguy3d.muted';
const url = (file: string) => `${import.meta.env.BASE_URL}audio/${file}.mp3`;

export interface PlayOptions {
  volume?: number;
  /** Playback rate; a little random variation keeps repeats from sounding identical. */
  rate?: number;
  /** Where it happens: quieter the farther it is from `listener`. */
  at?: Vec3;
  listener?: Vec3;
  /** Which way the listener faces (yaw, 0 = -Z): with it, a sound off to one side plays more in that ear. */
  facing?: number;
  /** How quickly it fades with distance (metres to half volume; default 8). */
  reach?: number;
}

/** How loud, and where in the stereo field, a sound at `o.at` is for the listener. */
function placed(o: PlayOptions): { volume: number; pan: number } {
  let volume = o.volume ?? 1;
  let pan = 0;
  if (o.at && o.listener) {
    const dx = o.at.x - o.listener.x, dz = o.at.z - o.listener.z;
    const d = Math.hypot(dx, o.at.y - o.listener.y, dz);
    volume /= 1 + d / (o.reach ?? 8);
    if (o.facing !== undefined && d > 0.5) {
      // Its right is (cos yaw, -sin yaw) on the ground
      pan = Math.max(-1, Math.min(1, ((dx * Math.cos(o.facing) - dz * Math.sin(o.facing)) / (Math.hypot(dx, dz) || 1)) * 0.85));
    }
  }
  return { volume, pan };
}

/**
 * Sounds made on the spot (no file): for CULL's newer machines. clang: a shot off a warden's shield;
 * bash: its shield slamming; whistle: a bomb falling; bay: a bomber's doors; pop: a splitter breaking;
 * rumble: a burrower digging; erupt: it bursting up.
 */
export type SynthName = 'clang' | 'bash' | 'whistle' | 'bay' | 'pop' | 'rumble' | 'erupt';

export class Sound {
  private ctx: AudioContext | null = null;
  private master!: GainNode;
  private sfxBus!: GainNode;
  private musicBus!: GainNode;
  private readonly buffers = new Map<string, AudioBuffer>();
  private readonly lastPlayed = new Map<string, number>();
  private track: { name: MusicName; source: AudioBufferSourceNode; gain: GainNode } | null = null;
  private wanted: MusicName | null = null;
  private hum: { osc: OscillatorNode; lfo: OscillatorNode; depth: GainNode; gain: GainNode } | null = null;
  muted = localStorage.getItem(MUTE_KEY) === '1';

  /** Call from a click or key press: browsers only allow audio after one. */
  start(): void {
    if (this.ctx) {
      void this.ctx.resume();
      return;
    }
    const ctx = (this.ctx = new AudioContext());
    this.master = ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 1;
    this.master.connect(ctx.destination);
    this.sfxBus = ctx.createGain();
    this.sfxBus.gain.value = (this.volumes.sfx / 10) * 0.85;
    this.sfxBus.connect(this.master);
    this.musicBus = ctx.createGain();
    this.musicBus.gain.value = (this.volumes.music / 10) * 0.5;
    this.musicBus.connect(this.master);
    for (const name of SFX) void this.load(`sfx_${name}`);
    for (const file of Object.values(MUSIC)) void this.load(file).then(() => this.wanted && this.music(this.wanted));
  }

  private async load(file: string): Promise<void> {
    try {
      const res = await fetch(url(file));
      if (!res.ok) return; // missing file: that sound just stays silent
      this.buffers.set(file, await this.ctx!.decodeAudioData(await res.arrayBuffer()));
    } catch {
      // Undecodable or offline: play on without it.
    }
  }

  private volumes = { music: 7, sfx: 8 };

  /** Mixer levels, 0..10 each (OPTIONS). */
  setVolumes(music: number, sfx: number): void {
    this.volumes = { music, sfx };
    if (!this.ctx) return;
    this.musicBus.gain.setTargetAtTime((music / 10) * 0.5, this.ctx.currentTime, 0.05);
    this.sfxBus.gain.setTargetAtTime((sfx / 10) * 0.85, this.ctx.currentTime, 0.05);
  }

  toggleMute(): boolean {
    this.muted = !this.muted;
    localStorage.setItem(MUTE_KEY, this.muted ? '1' : '0');
    if (this.ctx) this.master.gain.setTargetAtTime(this.muted ? 0 : 1, this.ctx.currentTime, 0.05);
    return this.muted;
  }

  play(name: SfxName, o: PlayOptions = {}): void {
    const ctx = this.ctx;
    const buf = this.buffers.get(`sfx_${name}`);
    if (!ctx || !buf) return;
    // The same sound many times in one instant just gets louder and muddier: once is enough.
    const now = ctx.currentTime;
    if (now - (this.lastPlayed.get(name) ?? -1) < 0.03) return;
    this.lastPlayed.set(name, now);
    const { volume, pan } = placed(o);
    if (volume < 0.03) return;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.playbackRate.value = (o.rate ?? 1) * (0.96 + Math.random() * 0.08);
    const gain = ctx.createGain();
    gain.gain.value = volume;
    if (pan) {
      const panner = ctx.createStereoPanner();
      panner.pan.value = pan;
      src.connect(gain).connect(panner).connect(this.sfxBus);
    } else src.connect(gain).connect(this.sfxBus);
    src.start();
  }

  private noise: AudioBuffer | null = null;

  private noiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.noise) return this.noise;
    const b = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return (this.noise = b);
  }

  /** Plays one of the made-on-the-spot sounds (SynthName). */
  synth(name: SynthName, o: PlayOptions = {}): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const now = ctx.currentTime;
    if (now - (this.lastPlayed.get(name) ?? -1) < 0.05) return;
    this.lastPlayed.set(name, now);
    const { volume, pan } = placed(o);
    if (volume < 0.03) return;
    const out = ctx.createGain();
    out.gain.value = volume;
    if (pan) {
      const p = ctx.createStereoPanner();
      p.pan.value = pan;
      out.connect(p).connect(this.sfxBus);
    } else out.connect(this.sfxBus);
    const r = (o.rate ?? 1) * (0.95 + Math.random() * 0.1);
    /** A tone: `type`, from `f0` to `f1` Hz over `len` s, peak `peak`, decaying. */
    const tone = (type: OscillatorType, f0: number, f1: number, len: number, peak: number, at = 0) => {
      const osc = ctx.createOscillator();
      osc.type = type;
      osc.frequency.setValueAtTime(f0 * r, now + at);
      osc.frequency.exponentialRampToValueAtTime(Math.max(1, f1 * r), now + at + len);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0, now + at);
      g.gain.linearRampToValueAtTime(peak, now + at + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, now + at + len);
      osc.connect(g).connect(out);
      osc.start(now + at);
      osc.stop(now + at + len + 0.05);
    };
    /** Filtered noise: `type` filter at `f0` to `f1` Hz over `len` s. */
    const hiss = (type: BiquadFilterType, f0: number, f1: number, len: number, peak: number, q = 1, at = 0, attack = 0.005) => {
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer(ctx);
      const f = ctx.createBiquadFilter();
      f.type = type;
      f.Q.value = q;
      f.frequency.setValueAtTime(f0, now + at);
      f.frequency.exponentialRampToValueAtTime(Math.max(1, f1), now + at + len);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0, now + at);
      g.gain.linearRampToValueAtTime(peak, now + at + attack);
      g.gain.exponentialRampToValueAtTime(0.0001, now + at + len);
      src.connect(f).connect(g).connect(out);
      src.start(now + at, Math.random() * 0.5);
      src.stop(now + at + len + 0.05);
    };
    switch (name) {
      case 'clang':
        // Metal: a few out-of-tune partials ringing, and a tick
        for (const [f, p] of [[620, 0.22], [1490, 0.14], [2310, 0.1], [3870, 0.06]] as const) tone('sine', f, f * 0.98, 0.5, p);
        hiss('highpass', 3000, 3000, 0.05, 0.25);
        break;
      case 'bash':
        tone('sine', 140, 45, 0.3, 0.6);
        hiss('lowpass', 1800, 200, 0.25, 0.4);
        for (const [f, p] of [[310, 0.12], [740, 0.08]] as const) tone('triangle', f, f, 0.35, p);
        break;
      case 'whistle':
        // A falling bomb: a high note sliding down
        tone('sine', 1900, 520, 0.9, 0.12);
        tone('sine', 1912, 525, 0.9, 0.06);
        break;
      case 'bay':
        tone('sawtooth', 160, 220, 0.25, 0.05);
        hiss('bandpass', 900, 600, 0.2, 0.15, 3);
        break;
      case 'pop':
        // Wet: a quick drop in pitch and a splat
        tone('sine', 520, 90, 0.22, 0.5);
        hiss('bandpass', 1400, 300, 0.18, 0.35, 2);
        tone('sine', 900, 300, 0.12, 0.2, 0.06);
        break;
      case 'rumble':
        hiss('lowpass', 220, 120, 0.7, 0.5, 1, 0, 0.12);
        tone('sine', 52, 40, 0.6, 0.25);
        break;
      case 'erupt':
        tone('sine', 110, 35, 0.5, 0.8);
        hiss('lowpass', 2400, 180, 0.6, 0.6);
        hiss('bandpass', 600, 250, 0.4, 0.3, 1.5, 0.05);
        break;
    }
  }

  /** Switches music (null: silence). Fades the old track out and the new one in; loops unless it's a jingle. */
  music(name: MusicName | null): void {
    this.wanted = name;
    const ctx = this.ctx;
    if (!ctx) return;
    if (this.track?.name === name) return;
    if (this.track) {
      const old = this.track;
      old.gain.gain.setTargetAtTime(0, ctx.currentTime, 0.15);
      old.source.stop(ctx.currentTime + 1);
      this.track = null;
    }
    if (!name) return;
    const buf = this.buffers.get(MUSIC[name]);
    if (!buf) return; // still loading: start() retries once it arrives
    const source = ctx.createBufferSource();
    source.buffer = buf;
    source.loop = name !== 'victory' && name !== 'cullrise'; // (CULL's cinematic: once, timed to it)
    const gain = ctx.createGain();
    gain.gain.value = 0;
    gain.gain.setTargetAtTime(1, ctx.currentTime, 0.1);
    source.connect(gain).connect(this.musicBus);
    source.start();
    this.track = { name, source, gain };
  }

  /**
   * The charge hum: a square wave rising while the Ultra Gun charges, warbling once it's full.
   * `held` is seconds held, or null to stop.
   */
  charge(held: number | null, half: number, full: number): void {
    const ctx = this.ctx;
    if (!ctx) return;
    if (held === null || held < 0.12) {
      if (this.hum) {
        const h = this.hum;
        h.gain.gain.setTargetAtTime(0, ctx.currentTime, 0.02);
        h.osc.stop(ctx.currentTime + 0.1);
        h.lfo.stop(ctx.currentTime + 0.1);
        this.hum = null;
      }
      return;
    }
    if (!this.hum) {
      const osc = ctx.createOscillator();
      osc.type = 'square';
      const lfo = ctx.createOscillator();
      lfo.frequency.value = 14;
      const depth = ctx.createGain();
      depth.gain.value = 0;
      lfo.connect(depth).connect(osc.frequency);
      const gain = ctx.createGain();
      gain.gain.value = 0;
      osc.connect(gain).connect(this.sfxBus);
      osc.start();
      lfo.start();
      this.hum = { osc, lfo, depth, gain };
    }
    const t = ctx.currentTime;
    const k = Math.min(1, held / full);
    this.hum.osc.frequency.setTargetAtTime(180 + k * 520, t, 0.05);
    this.hum.gain.gain.setTargetAtTime(held >= half ? 0.05 : 0.03, t, 0.05);
    this.hum.depth.gain.setTargetAtTime(held >= full ? 120 : held >= half ? 30 : 0, t, 0.05);
  }
}
