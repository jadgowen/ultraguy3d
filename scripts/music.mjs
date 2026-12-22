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
/** The remade ones that are here (the game reads it: src/audio.ts). */
const MADE = join(OUT, '..', '..', 'src', 'newMusic.json');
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


// ---- The stages' own music: a loop each (about 90 s) ------------------------------------------------------------

/** A stage's loop: its global styles, and three sections (the last turning back into the first). */
const stage = (styles, a, b, c) => ({
  positive_global_styles: [...styles, 'video game level music', 'instrumental', 'loopable'],
  negative_global_styles: NEGATIVE,
  sections: [
    { section_name: 'Into it', positive_local_styles: a, negative_local_styles: [], duration_ms: 30000, lines: [] },
    { section_name: 'The theme', positive_local_styles: b, negative_local_styles: [], duration_ms: 35000, lines: [] },
    { section_name: 'Round again', positive_local_styles: [...c, 'building back into the start', 'seamless loop point'], negative_local_styles: [], duration_ms: 25000, lines: [] },
  ],
});

Object.assign(TRACKS, {
  // SCALE's walker: Rivet's mech, stomping through the city
  walker: stage(
    ['stomping mech rock', 'heavy distorted guitars and big brass stabs', 'huge drums with metallic clanks', 'triumphant and destructive fun', '120 bpm'],
    ['chugging palm-muted riff', 'hydraulic hiss and servo whine textures', 'stomp-stomp-clap drum groove'],
    ['big heroic brass melody over the riff', 'crash cymbals on every downbeat'],
    ['breakdown with a giant single stomp every bar', 'the riff climbing back in'],
  ),
  // SPLINE's rail yard: grinding rails over a culled viaduct at sundown
  // The night line (round 177): a grind run across the city in the dark, chased: covert, and fast
  railyard: stage(
    ['covert stealth espionage electronic', 'dark minimal drum and bass', 'night city infiltration', 'tense and hushed but relentless', 'muted plucked synths and deep sub bass', 'no bright melodies', '174 bpm'],
    ['tight muffled breakbeat with ghost-note hi-hats', 'pulsing sub bass', 'sparse muted pluck motif in a minor key', 'distant city ambience'],
    ['rolling breakbeats at full pace', 'sneaking staccato synth riff', 'dark filtered pads', 'metallic rail-grind textures', 'a low wordless synth motif like a spy theme'],
    ['drums drop to a ticking hi-hat and heartbeat kick', 'filter sweeping back open', 'tension rising'],
  ),
  // VANTAGE's gallery of perspective: things only whole from one spot
  vantage: stage(
    ['dreamy mysterious puzzle music', 'music box and celesta', 'warm analog synth pads', 'soft pulsing electronic beat', 'wistful', '96 bpm'],
    ['lone music box melody', 'gentle reversed textures', 'soft heartbeat kick'],
    ['strings join the music box', 'shimmering arpeggios', 'a hopeful lift'],
    ['the melody seen from another angle, inverted', 'pads swelling'],
  ),
  // The Depth Works: a sorting plant of chambers and viewports
  depthworks: stage(
    ['clockwork puzzle groove', 'marimba and plucked synths', 'cool minimal electronic', 'curious and clever', 'deep sub bass', '110 bpm'],
    ['interlocking marimba patterns', 'conveyor-belt shaker rhythm', 'soft clicks and ticks'],
    ['a bright synth melody over the clockwork', 'echoing delays like rooms within rooms'],
    ['everything drops out but the sub and a ticking clock', 'patterns stacking back up'],
  ),
  // The sortie: the UltraGlider across the void
  sortie: stage(
    ['soaring aerial action', 'orchestral and synthwave hybrid', 'heroic horns and racing strings', 'fast driving drums', 'wind and speed', '160 bpm'],
    ['racing string ostinato', 'pulsing synth bass', 'snare rolls'],
    ['huge heroic horn melody', 'choir pads', 'wide open sky'],
    ['into the void: sparse and vast, a lone synth', 'the ostinato racing back in'],
  ),
  // CULL's lead-up: the last walk in
  mission9: stage(
    ['dark tense cinematic electronic', 'ominous low strings and brass', 'glitching digital textures', 'slow building dread', 'everything at stake', '90 bpm'],
    ['low drone and ticking pulse', 'distant metallic hits', 'a single uneasy piano motif'],
    ['strings rising with the motif', 'heavy toms', 'wordless choir far off'],
    ['near silence and a heartbeat', 'the motif returning, darker'],
  ),
});

// ---- Remade: the stages that have been rebuilt since their tracks were made (docs/boss-polish.md round 208) -------
// Their old tracks play till these are here; each one's switched to as it's made (src/newMusic.json).

Object.assign(TRACKS, {
  // SPRING LOADED: after VERTEX, over the rooftops, thrown from coil to coil
  new_mission1: stage(
    ['bouncy rooftop chase', 'big band brass and surf guitar', 'elastic synth bass', 'breathless and cheeky', '156 bpm'],
    ['boinging bass riff', 'walking hi-hats', 'guitar stabs on the off-beat'],
    ['brass melody that leaps up in octaves and falls back', 'hand claps', 'swooping strings on every big jump'],
    ['drums drop out, a long held note as if in mid air', 'then landing back on the riff'],
  ),
  // CUTTING EDGE: Meridian City sliding apart behind you, one straight line at a time
  new_mission2: stage(
    ['urgent precision chase', 'staccato strings and razor sharp synths', 'taut dry drums', 'elegant and dangerous', 'minor key', '168 bpm'],
    ['relentless sixteenth-note string ostinato', 'metallic blade scrapes in rhythm', 'pulsing bass'],
    ['a cold elegant violin melody', 'accents like cuts, then silence, then on'],
    ['everything slides down in pitch as if sliced through', 'the ostinato starting again, closer'],
  ),
  // SURFACE TENSION: down through a reef that goes dark
  new_mission3: stage(
    ['underwater exploration', 'glassy electric piano and marimba', 'warm round bass', 'weightless wonder turning uneasy', '100 bpm'],
    ['bubbling arpeggios', 'soft brushed drums', 'slow swelling pads like tides'],
    ['a wide graceful melody on flute and synth', 'whale-like calls far away'],
    ['darker and deeper, sub bass and sonar pings', 'light coming back in the arpeggios'],
  ),
  // LINE OF SIGHT: up a lighthouse, unseen, by the dark
  new_mission4: stage(
    ['stealth music', 'pizzicato strings, bass clarinet and brushed drums', 'candlelit library at night', 'tiptoeing and clever', '104 bpm'],
    ['tiptoeing pizzicato bass line', 'a clock ticking in time', 'long pauses'],
    ['sly clarinet melody', 'harp runs like a beam of light sweeping past'],
    ['held breath: one high string note', 'the bass line creeping back'],
  ),
  // DRAW DISTANCE: looking for Pip in the fog, lantern by lantern
  new_mission5: stage(
    ['lonely foggy marsh', 'muted piano, bowed vibraphone and low cello', 'hollow wooden percussion', 'worried but tender', '84 bpm'],
    ['sparse piano notes with long echoes', 'distant frogs and water textures', 'soft heartbeat drum'],
    ['a small hopeful music-box motif calling, and a cello answering it', 'warm lantern-glow strings'],
    ['the fog closing: dissonant pads', 'the little motif again, nearer'],
  ),
  // WHICH WAY IS UP: a house that turns round you
  new_mission6: stage(
    ['disorienting puzzle fortress', 'waltz that keeps losing its beat', 'pipe organ, tuned percussion and heavy synth bass', 'grand and topsy-turvy', '112 bpm'],
    ['lurching organ pattern', 'creaking timber textures', 'heavy downbeats that move'],
    ['a grand melody that turns upside down halfway', 'timpani rolling round the room'],
    ['a slow tumble: everything glides down an octave', 'landing on its feet'],
  ),
  // NEAR PLANE: the world's edge, coming away in sheets
  new_mission7: stage(
    ['edge of the world', 'glitching breakbeat with vast empty pads', 'half the instruments missing at any moment', 'exhilarating vertigo', '138 bpm'],
    ['drums that cut out and back in', 'thin high synth lines', 'wind'],
    ['a huge open melody over nothing', 'deep sub drops'],
    ['down to a single flickering tone', 'the beat snapping back'],
  ),
  // BEHIND EVERYTHING: wire, wool, and what's left over
  new_mission8: stage(
    ['backstage of reality', 'prepared piano, plucked wire and loom rhythms', 'dark ambient electronic', 'homespun and uncanny', '120 bpm'],
    ['clacking loom percussion', 'thrumming cables', 'low drone'],
    ['a threadbare folk melody that keeps unravelling', 'strings picking up the thread'],
    ['knots of overlapping rhythms', 'pulled tight into the start'],
  ),
  // THE BACKS OF THINGS: the credits (src/game/credits.ts: 134 s, place by place, blank to finished)
  new_ending: {
    positive_global_styles: ['heartfelt ending credits', 'piano and full warm orchestra with synths', 'starts almost empty and ends enormous', 'the hero theme at last in a major key', 'instrumental', '104 bpm'],
    negative_global_styles: NEGATIVE,
    sections: [
      { section_name: 'Blank', positive_local_styles: ['solo piano, a few notes', 'space'], negative_local_styles: ['drums'], duration_ms: 22000, lines: [] },
      { section_name: 'Colour', positive_local_styles: ['strings and glockenspiel joining one by one', 'light drums'], negative_local_styles: [], duration_ms: 32000, lines: [] },
      { section_name: 'Everywhere', positive_local_styles: ['full band, soaring heroic melody', 'brass and choir'], negative_local_styles: [], duration_ms: 40000, lines: [] },
      { section_name: 'It looks too', positive_local_styles: ['a shy new counter-melody on a single synth joins the hero theme', 'tender'], negative_local_styles: [], duration_ms: 18000, lines: [] },
      { section_name: 'Home', positive_local_styles: ['the biggest, warmest statement', 'then settling to piano and one last chord'], negative_local_styles: [], duration_ms: 28000, lines: [] },
    ],
  },
});

// ---- The bosses: one track each, in two phases (scripts/music-phases.json) ---------------------------------------

const PHASES = JSON.parse(readFileSync(join(dirname(fileURLToPath(import.meta.url)), 'music-phases.json'), 'utf8'));
const ms = ([a, b]) => Math.round((b - a) * 1000);

/** A boss's track: the fight (two sections, looping), the turn (a swell into the last phase), the last stand
 *  (two sections, looping, harder and faster, the same themes). */
const boss = (styles, motif, fight, last) => ({
  positive_global_styles: [...styles, 'boss battle theme', 'video game', 'instrumental', `main motif: ${motif}`],
  negative_global_styles: NEGATIVE,
  sections: [
    { section_name: 'Fight', positive_local_styles: [...fight, 'introduce the main motif'], negative_local_styles: [], duration_ms: ms(PHASES.fight) / 2, lines: [] },
    { section_name: 'Fight theme', positive_local_styles: [...fight, 'main motif in full', 'ends leading seamlessly back to the start of the fight'], negative_local_styles: [], duration_ms: ms(PHASES.fight) / 2, lines: [] },
    { section_name: 'The turn', positive_local_styles: ['sudden break', 'riser and drum roll building fast', 'the main motif in low brass, ominous', 'huge hit at the end'], negative_local_styles: [], duration_ms: ms(PHASES.turn), lines: [] },
    { section_name: 'Last stand', positive_local_styles: [...last, 'faster and more intense than before', 'main motif at full force'], negative_local_styles: [], duration_ms: ms(PHASES.last) / 2, lines: [] },
    { section_name: 'Last stand theme', positive_local_styles: [...last, 'climax', 'ends leading seamlessly back to the start of the last stand'], negative_local_styles: [], duration_ms: ms(PHASES.last) / 2, lines: [] },
  ],
});

Object.assign(TRACKS, {
  boss_vertex: boss(
    ['bouncy aggressive electro-rock', 'springy synth bass', 'punchy drums', 'playful menace', '140 bpm'],
    'a bouncing octave-leaping synth riff',
    ['boing-like pitch-bending synth stabs', 'stop-start rhythms'],
    ['distorted guitars doubling the riff', 'double-time drums', 'alarm-like synth'],
  ),
  boss_edge: boss(
    ['industrial metal', 'anvil and hammer percussion', 'grinding distorted guitars', 'molten foundry heat', '150 bpm'],
    'a sharp descending blade-like guitar riff',
    ['clanging metal percussion', 'chugging riff', 'sparks of synth'],
    ['blast-beat drums', 'shredding lead guitar', 'brass stabs like sword strikes'],
  ),
  boss_face: boss(
    ['crystalline orchestral electronic', 'glassy bell synths', 'big choir pads', 'cold and grand', '130 bpm'],
    'a mirrored rising and falling bell melody',
    ['shimmering glass arpeggios', 'tight electronic drums', 'low strings'],
    ['the choir in full', 'shattering glass percussion', 'pounding timpani'],
  ),
  boss_depth: boss(
    ['cold mechanical electronic', 'relentless sequencer', 'deep sub bass', 'layered echoes', 'clinical menace', '135 bpm'],
    'a stacked four-note sequencer figure that layers on itself',
    ['ticking sequenced bass', 'metallic sorting clunks', 'cold pads'],
    ['every layer stacked at once', 'industrial drums', 'alarm synths'],
  ),
  boss_ray: boss(
    ['bright heroic synth rock', 'laser-like lead synths', 'soaring brass', 'high on a skyscraper in the sun', '155 bpm'],
    'a blazing high brass and synth fanfare',
    ['sweeping laser arpeggios', 'driving rock drums', 'shining pads'],
    ['the fanfare in full brass and guitars', 'double-time', 'blinding intensity'],
  ),
  boss_spline: boss(
    ['high-speed western synthwave', 'twangy guitars and analog synths', 'train-rhythm drums', 'sunset showdown', '160 bpm'],
    'a swooping curving slide-guitar melody',
    ['galloping train beat', 'whip-crack snare', 'synth bass gallop'],
    ['full-speed locomotive drums', 'screaming slide guitar', 'brass showdown stabs'],
  ),
  boss_fog: boss(
    ['eerie dark ambient action', 'breathy whispery textures', 'taiko drums in the distance', 'misty and unsettling', '120 bpm'],
    'a haunting flute-like melody that drifts in and out',
    ['muffled drums', 'hissing mist textures', 'low drones'],
    ['the taiko up close and pounding', 'the melody shrieking', 'distorted bass'],
  ),
  boss_normal: boss(
    ['disorienting progressive rock and organ', 'rotating arpeggios', 'odd meter 7/8', 'gothic fortress', '138 bpm'],
    'a cathedral organ figure that turns over itself',
    ['organ arpeggios', 'tricky odd-meter drums', 'bass following the organ'],
    ['full pipe organ and choir', 'guitars and organ in unison', 'thundering drums'],
  ),
  boss_scale: boss(
    ['colossal heavy orchestral metal', 'massive slow brass', 'earth-shaking drums', 'a giant', '100 bpm half-time feel'],
    'a huge slow three-note brass theme',
    ['heavy stomping half-time drums', 'low brass', 'chugging guitars'],
    ['double-time thrash drums', 'full orchestra and guitars', 'the three-note theme as a roar'],
  ),
  boss_clip: boss(
    ['glitch electronic breakbeat', 'stuttering chopped synths', 'bitcrushed but modern', 'disorienting and fast', '170 bpm'],
    'a stuttering chopped synth hook that skips like a glitch',
    ['chopped breakbeats', 'glitching stutters', 'deep wobbling bass'],
    ['everything glitching at once', 'drum and bass intensity', 'the hook copied and layered'],
  ),
  boss_vantage: boss(
    ['tragic elegant orchestral', 'piano and strings', 'a dark waltz', 'perspective and memory', 'beautiful and sad', '3/4 time'],
    'a wistful piano waltz melody',
    ['dark waltz in strings', 'piano melody', 'pizzicato'],
    ['full orchestra waltz at fever pitch', 'choir', 'pounding timpani on the downbeats'],
  ),
  boss_mesh: boss(
    ['grand dark orchestral and electronic', 'choir and brass', 'metallic textures', 'the sum of all the lieutenants', '145 bpm'],
    'a heavy brass motif built from many short motifs stitched together',
    ['stitched fragments of themes', 'metallic percussion', 'driving strings'],
    ['full choir and orchestra and synths together', 'relentless drums', 'triumphant menace'],
  ),
  boss_skybox: boss(
    ['soaring aerial synthwave and orchestra', 'racing arpeggios', 'vast open sky', 'a sun inside a box', '165 bpm'],
    'a sweeping skyward horn melody',
    ['racing synth arpeggios', 'driving drums', 'wide string pads'],
    ['choir and horns at full height', 'blazing synth leads', 'double-time drums'],
  ),
});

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
      if (name.startsWith('new_')) {
        const list = JSON.parse(readFileSync(MADE, 'utf8'));
        if (!list.includes(name)) writeFileSync(MADE, `${JSON.stringify([...list, name].sort())}\n`);
      }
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
