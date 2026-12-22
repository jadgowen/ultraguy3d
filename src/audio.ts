// Sound: music and effects generated for the 2D game (ElevenLabs, in its art/audio.mjs), loaded
// from public/audio, plus a synthesized hum for the charge shot. Web Audio only starts after a
// click, so start() is called from the click that starts play. M toggles sound.
import type { Vec3 } from './game/collision';
import type { TuneId } from './game/score';
import type { Chapter } from './levels';
import { Ambience } from './ambience';
import { Band } from './band';
import made from './newMusic.json';

const SFX = [
  'shoot', 'chargeShot', 'hit', 'weakHit', 'deflect', 'enemyDie', 'hurt', 'die', 'pickup', 'enemyShot',
  'zap', 'checkpoint', 'door', 'ready', 'jump', 'land', 'explode', 'select', 'whoosh', 'splash', 'bubble',
  'crumble', 'punch', 'punchBlock', 'pip_chirp', 'pip_startle', 'wind', 'glitch',
] as const;
export type SfxName = (typeof SFX)[number];

const TRACKS = { title: 'music_title', stage: 'music_powerplant', reef: 'music_reef', boss: 'music_boss', victory: 'music_jingle_victory', prologue: 'music_intro', hub: 'music_shop', chase: 'music_chase', foundry: 'music_foundry', memories: 'music_memories', climb: 'music_climb', marsh: 'music_canopy', fortress: 'music_fortress', edge: 'music_shooter', backface: 'music_dungeon', finalboss: 'music_finalboss', cullrise: 'music_cullrise', ending: 'music_ending',
  // The later stages' own (scripts/music.mjs)
  walker: 'music_walker', railyard: 'music_railyard', vantage: 'music_vantage', depthworks: 'music_depthworks', sortie: 'music_sortie', cullwalk: 'music_mission9',
  // Each boss's own, in two phases (PHASED)
  boss_vertex: 'music_boss_vertex', boss_edge: 'music_boss_edge', boss_face: 'music_boss_face', boss_depth: 'music_boss_depth', boss_ray: 'music_boss_ray',
  boss_spline: 'music_boss_spline', boss_fog: 'music_boss_fog', boss_normal: 'music_boss_normal', boss_scale: 'music_boss_scale', boss_clip: 'music_boss_clip',
  boss_vantage: 'music_boss_vantage', boss_mesh: 'music_boss_mesh', boss_skybox: 'music_boss_skybox' } as const;
export type MusicName = keyof typeof TRACKS;
/** Stages rebuilt since their tracks were made: the new one, once there is one (scripts/music.mjs keeps the list). */
export const REMADE: Partial<Record<MusicName, string>> = {
  chase: 'new_mission1', foundry: 'new_mission2', reef: 'new_mission3', climb: 'new_mission4', marsh: 'new_mission5', fortress: 'new_mission6', edge: 'new_mission7', backface: 'new_mission8', ending: 'new_ending',
};
export const MUSIC: Record<MusicName, string> = Object.fromEntries(Object.entries(TRACKS).map(([name, file]) => {
  const to = REMADE[name as MusicName];
  return [name, to && (made as string[]).includes(to) ? `music_${to}` : file];
})) as Record<MusicName, string>;
/** How every boss's own track is laid out (seconds; scripts/music-phases.json): the fight loops, the turn plays
 *  once when it's down to its last phase, then the last stand loops. */
export const PHASED = { fight: [0, 64], turn: [64, 72], last: [72, 128] } as const;
export const isPhased = (name: MusicName): boolean => name.startsWith('boss_');
/** How many music tracks are kept decoded at once (what's playing, what's next, the title and the jingle). */
const MUSIC_KEPT = 5;

/** The band beside the records: as loud as they are (measured, both about -12 LUFS: docs/boss-polish.md round 208). */
const BAND_LEVEL = 0.95;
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
export type SynthName = 'clang' | 'bash' | 'whistle' | 'bay' | 'pop' | 'rumble' | 'erupt' | 'horn' | 'cullzap';

export class Sound {
  private ctx: AudioContext | null = null;
  private master!: GainNode;
  private sfxBus!: GainNode;
  private musicBus!: GainNode;
  /** What the music goes through: a door shut on it (underwater, paused), and a hand on the volume (somebody talking). */
  private door!: BiquadFilterNode;
  private duck!: GainNode;
  private band: Band | null = null;
  private air: Ambience | null = null;
  private place: Chapter | null = null;
  private readonly buffers = new Map<string, AudioBuffer>();
  private readonly lastPlayed = new Map<string, number>();
  private track: { name: MusicName; source: AudioBufferSourceNode; gain: GainNode; last?: boolean } | null = null;
  private wanted: MusicName | null = null;
  /** Music fetched and decoded, or on its way (by file); the most recently wanted last. Decoded, a track's a lot
   *  of memory (a two-minute one about 50 MB), so only the last MUSIC_KEPT are kept. */
  private readonly musicLoads = new Map<string, Promise<void>>();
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
    this.door = ctx.createBiquadFilter();
    this.door.type = 'lowpass';
    this.door.frequency.value = 20000;
    this.door.Q.value = 0.3;
    this.duck = ctx.createGain();
    this.musicBus.connect(this.door).connect(this.duck).connect(this.master);
    this.band = new Band(ctx, this.musicBus, BAND_LEVEL);
    this.air = new Ambience(ctx, this.sfxBus, this.noiseBuffer(ctx));
    this.air.go(this.place);
    for (const name of SFX) void this.load(`sfx_${name}`);
    // (music's fetched when it's wanted, or about to be: prefetch)
    if (this.wanted) this.music(this.wanted);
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
      case 'horn':
        // A train's horn, coming at you: a held minor chord, a little flat
        for (const [f, p] of [[233, 0.075], [277, 0.06], [349, 0.05]] as const) tone('sawtooth', f, f * 0.985, 1.4, p);
        break;
      case 'cullzap':
        // A rail being culled: a buzzing drop, a crackle
        tone('square', 900, 120, 0.5, 0.05);
        hiss('bandpass', 2200, 600, 0.45, 0.2, 4);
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

  /** Fetches a track ahead of time (a stage's boss's own, as the stage starts), so it's ready when it's wanted. */
  prefetch(name: MusicName): void {
    if (!this.ctx) return;
    const file = MUSIC[name];
    const had = this.musicLoads.get(file);
    this.musicLoads.delete(file);
    // (dropped before it got here: not kept)
    this.musicLoads.set(file, had ?? this.load(file).then(() => void (this.musicLoads.has(file) || this.buffers.delete(file))));
    // Too many kept: the least recently wanted go (never what's playing)
    for (const old of this.musicLoads.keys()) {
      if (this.musicLoads.size <= MUSIC_KEPT) break;
      if (old === file || (this.track && MUSIC[this.track.name] === old)) continue;
      this.musicLoads.delete(old);
      this.buffers.delete(old);
    }
  }

  /**
   * A champion's tune, live (null: it's over; `won`: with a big finish). What was on before, or what's asked for
   * meanwhile, comes back after. `hot`: it's half beaten. Call it every frame.
   */
  champion(id: TuneId | null, hot = false, won = false): void {
    const b = this.band, ctx = this.ctx;
    if (!b || !ctx) return;
    if (id !== b.playing) {
      if (id) {
        const after = this.wanted;
        b.stop(false);
        this.music(null);
        this.wanted = after;
        b.start(id);
      } else {
        b.stop(won);
        const after = this.wanted;
        // (A breath, before the stage's own comes back)
        globalThis.setTimeout(() => { if (!b.playing && this.wanted === after && !this.track) this.music(after); }, won ? 2600 : 500);
      }
    }
    b.hot = hot;
    b.tick();
  }

  /** Each frame: how shut the door is on the music (0..1), how far it's turned down (0..1), and how much of the place you hear. */
  mix(muffled: number, down: number, air: number): void {
    const ctx = this.ctx;
    if (!ctx) return;
    this.door.frequency.setTargetAtTime(20000 * (420 / 20000) ** muffled, ctx.currentTime, 0.12);
    this.duck.gain.setTargetAtTime(1 - down, ctx.currentTime, 0.18);
    this.air?.tick(air);
  }
  /** Where you are, for what it sounds like (src/ambience.ts). */
  goTo(place: Chapter | null): void {
    this.place = place;
    this.air?.go(place);
  }

  /** Switches music (null: silence). Fades the old track out and the new one in; loops unless it's a jingle. */
  music(name: MusicName | null): void {
    this.wanted = name;
    const ctx = this.ctx;
    if (!ctx) return;
    if (this.track?.name === name || (this.band?.playing && name)) return; // (it's for after the champion)
    if (this.track) {
      const old = this.track;
      old.gain.gain.setTargetAtTime(0, ctx.currentTime, 0.15);
      old.source.stop(ctx.currentTime + 1);
      this.track = null;
    }
    if (!name) return;
    this.prefetch(name);
    const buf = this.buffers.get(MUSIC[name]);
    if (!buf) {
      // Still loading: it starts once it's here, if it's still what's wanted
      void this.musicLoads.get(MUSIC[name])?.then(() => {
        if (this.wanted === name && !this.track && this.buffers.has(MUSIC[name])) this.music(name); // (not if it failed)
      });
      return;
    }
    const source = ctx.createBufferSource();
    source.buffer = buf;
    source.loop = name !== 'victory' && name !== 'cullrise'; // (CULL's cinematic: once, timed to it)
    // A boss's own: only its fight loops, till its last phase (lastPhase)
    if (isPhased(name) && buf.duration >= PHASED.turn[0]) {
      source.loopStart = PHASED.fight[0];
      source.loopEnd = PHASED.fight[1];
    }
    const gain = ctx.createGain();
    gain.gain.value = 0;
    gain.gain.setTargetAtTime(1, ctx.currentTime, 0.1);
    source.connect(gain).connect(this.musicBus);
    source.start();
    this.track = { name, source, gain };
  }

  /**
   * The boss is down to its last phase: its track goes through its turn (a swell and a hit) into its last stand,
   * and loops that. Once; nothing if the music's not a boss's own.
   */
  lastPhase(): void {
    const ctx = this.ctx, t = this.track;
    if (!ctx || !t || t.last || !isPhased(t.name)) return;
    t.last = true;
    const buf = t.source.buffer;
    if (!buf || buf.duration < PHASED.last[0] + 4) return;
    const source = ctx.createBufferSource();
    source.buffer = buf;
    source.loop = true;
    source.loopStart = PHASED.last[0];
    source.loopEnd = Math.min(PHASED.last[1], buf.duration);
    const gain = ctx.createGain();
    gain.gain.value = 0;
    gain.gain.setTargetAtTime(1, ctx.currentTime, 0.06);
    source.connect(gain).connect(this.musicBus);
    source.start(ctx.currentTime, PHASED.turn[0]);
    t.gain.gain.setTargetAtTime(0, ctx.currentTime, 0.12);
    t.source.stop(ctx.currentTime + 0.8);
    this.track = { name: t.name, source, gain, last: true };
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
