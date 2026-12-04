// New music for Ultraguy 3D, from ElevenLabs' music model.
//
//   node scripts/music.mjs              # everything here that's missing
//   node scripts/music.mjs --force cullrise finalboss
//
// Writes public/audio/music_<name>.mp3. The key comes from ELEVENLABS_API_KEY or ~/.elevenlabs_api_key; it's
// never written anywhere or printed.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'audio');
const API = 'https://api.elevenlabs.io/v1';

const NEGATIVE = ['chiptune', '8-bit', 'vocals with words', 'pop', 'rap', 'lo-fi', 'comedy'];

/** Each: a composition plan (sections and their lengths), so the cinematic's track lines up with it. */
const TRACKS = {
  // CULL's cinematic (14.5 s, src/game/cullArena.ts VOID.cine): it shows itself, the walls go, the floor breaks
  cullrise: {
    positive_global_styles: ['dark cinematic orchestral', 'glitching digital textures', 'ominous', 'huge', 'trailer music'],
    negative_global_styles: NEGATIVE,
    sections: [
      { section_name: 'Presence', positive_local_styles: ['low sub drone', 'distant wordless choir', 'single deep piano notes', 'held breath'], negative_local_styles: ['drums'], duration_ms: 3200, lines: [] },
      { section_name: 'The walls fall', positive_local_styles: ['rising string ostinato', 'timpani rolls building', 'glitching digital stutters', 'metallic impacts'], negative_local_styles: [], duration_ms: 3200, lines: [] },
      { section_name: 'The floor breaks', positive_local_styles: ['full wordless choir swelling', 'brass rising in semitones', 'pounding taiko and timpani', 'crescendo'], negative_local_styles: [], duration_ms: 5000, lines: [] },
      { section_name: 'Last words', positive_local_styles: ['sudden near silence', 'single held choir chord', 'heartbeat drum', 'then one massive orchestral hit'], negative_local_styles: [], duration_ms: 3100, lines: [] },
    ],
  },
  // The fight itself: loops
  finalboss: {
    positive_global_styles: [
      'epic final boss battle theme', 'cinematic orchestral and dark electronic hybrid', 'full wordless choir', 'pounding timpani and taiko',
      'driving glitchy synth arpeggios', 'distorted electric guitars', 'soaring strings', 'relentless', 'heroic against overwhelming odds', 'minor key', '150 bpm',
    ],
    negative_global_styles: NEGATIVE,
    sections: [
      { section_name: 'Onslaught', positive_local_styles: ['driving synth arpeggio and staccato strings', 'pounding drums', 'menacing brass motif'], negative_local_styles: [], duration_ms: 30000, lines: [] },
      { section_name: 'Hero theme', positive_local_styles: ['soaring heroic string and horn melody over the drive', 'guitars doubling the bass'], negative_local_styles: [], duration_ms: 35000, lines: [] },
      { section_name: 'Into the void', positive_local_styles: ['half-time breakdown', 'glitching digital textures', 'low choir chant', 'tension building'], negative_local_styles: [], duration_ms: 25000, lines: [] },
      { section_name: 'Climax', positive_local_styles: ['full choir and orchestra at full force', 'the menacing motif and the hero melody together', 'double-time drums'], negative_local_styles: [], duration_ms: 35000, lines: [] },
      { section_name: 'Turnaround', positive_local_styles: ['the opening arpeggio returning', 'building back into the start', 'seamless loop point'], negative_local_styles: [], duration_ms: 15000, lines: [] },
    ],
  },
};

const keyFile = join(homedir(), '.elevenlabs_api_key');
const key = process.env.ELEVENLABS_API_KEY || (existsSync(keyFile) ? readFileSync(keyFile, 'utf8').trim() : '');
if (!key) {
  console.error('Set ELEVENLABS_API_KEY or create ~/.elevenlabs_api_key first.');
  process.exit(1);
}

const args = process.argv.slice(2);
const force = args.includes('--force');
const only = new Set(args.filter((a) => !a.startsWith('--')));

for (const [name, plan] of Object.entries(TRACKS)) {
  if (only.size && !only.has(name)) continue;
  const path = join(OUT, `music_${name}.mp3`);
  if (!force && existsSync(path)) continue;
  process.stdout.write(`music ${name} ... `);
  for (let attempt = 1; ; attempt++) {
    try {
      const res = await fetch(`${API}/music`, {
        method: 'POST',
        headers: { 'xi-api-key': key, 'Content-Type': 'application/json' },
        body: JSON.stringify({ composition_plan: plan, model_id: 'music_v1' }),
      });
      if (!res.ok) throw new Error(`${res.status} ${(await res.text()).slice(0, 300)}`);
      writeFileSync(path, Buffer.from(await res.arrayBuffer()));
      console.log('ok');
      break;
    } catch (e) {
      if (attempt >= 2) {
        console.log(`failed: ${e.message}`);
        break;
      }
      process.stdout.write(`(retrying: ${e.message}) `);
    }
  }
}
