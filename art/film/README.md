# The film

The game's own places and bosses, filmed as they fight, then lit and shot again in Blender (5.3, Eevee, 4K).

**The beach** (UltraGuy lands, CULL's eye opens): `blender -b --python beach.py` makes `shot.blend`;
`blender -b shot.blend --python frames.py -- <folder> 100 1:193` renders it; `zsh beach-sound.sh 2.7` makes its sound, `mix.wav`.
CULL is `cull.glb` (from `export-cull.js`).

**Every other shot:**

1. Get the places out of the game. `python3 receive.py glb`; copy `export.ts` to `src/_film.ts` (not to be committed);
   with the dev server on, in the console: `F = await import('/src/_film.ts'); await F.fight('edge', 6, 6)`. That starts the fight, waits
   six seconds, films six, and sends `edge.glb` and `edge.json`. (Chapters: `F.loading.goTo('hub')`, `F.settle()`, `F.shoot('hub', 5)`.)
2. `blender -b --python shots.py -- edge look 6 40` draws two quick frames; `-- edge save` makes `blend/edge.blend`.
3. `zsh queue.sh` renders everything in `queue.txt`, one after another. Frames done are kept, so stop and start it as you like.

`scenes.py` has what they share: bringing a place in, UltraGuy's poses, light, haze, the camera. A shot's a line in `shots.py`.

`logo.py` (the name in letters, their outlines from `glyph.swift`), `charge.py` (the leap at CULL, from the beach's `shot.blend`) and `visor.py`
are shots on their own: `look` and `save` the same way. `cards.py` makes the words between.

**The trailer:** `cut.py` has every cut, on the bars of VERTEX's music (`beats.py` finds them): `cut.py list`, `cut.py sound`, `cut.py picture 1608`.
