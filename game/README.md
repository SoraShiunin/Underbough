# Underbough · Blood edition

Guide a ceramic ball through 17 procedurally generated regions, from giant redwoods to a submerged reef. Drop through an opening and carry your momentum onto the next trail. See [Journey art](BIOME-ART.md) for a field guide to local terrain, obstacles and weather.

## Play

From this directory, run `python -B build-multi.py` with Python 3.12. Open
`dist/client/index.html` in your browser. Freecam, solo rides, ghost replays
and the ball editor work offline. Online races and daily boards require a
room service on the same origin. See [Hosting](#hosting) below.

Open **Freecam** from the main menu to explore any of the 17 biomes. The biome picker is independent of the riding journal. During a solo Endless descent, pause and open **Freecam** to explore the current scene. Exit to return to the same pause screen. Freecam stays within 40 metres of the ball and can pass through scenery.

To stand where a journal picture was taken, open **Biomes** on the title screen, choose the landscape and select **Freecam** on its preview. You can visit locked landscapes this way. Exit to return to the same journal entry. The ride unlocks and your pending trail selection stay separate.

Fly with WASD, rise with E and descend with Q. Drag or use the arrow keys to look around. Scroll to zoom. Shift speeds up and Ctrl slows down. Space freezes or resumes the environment. B toggles the ball, H hides or restores controls, and R recenters. Esc closes an open settings panel or exits Freecam. On touchscreens use the stick and height arrows, drag to look, pinch to zoom and tap the view to restore hidden controls. The camera panel adjusts speed, field of view and sun position while the scene is moving or frozen.

- **Endless descent** generates terrain ahead indefinitely. Daylight fades to dusk and moonlight before the next dawn. Weather depends on the region. Rain fills shallow pools, snow blows over the ice and storms send sand across the dunes. Underwater, bubbles rise toward a moving ceiling of light.
- Open **Customize ball** from the title or pause menu. Pick a preset, then change the pattern, finish and colours. Drag the ball to turn it or focus the preview and use the arrow keys. **Apply** equips it. **Cancel** discards your changes. **Original** followed by **Apply** restores the cream and red stripe.
- In **Settings**, use **Keep HUD visible** to keep stats and controls on screen. By default, press H, move near the top edge or tap the trail to reveal them for three seconds. Enable **Ride announcements** for landmark names, hints and split times. Set **HUD opacity** from 0% to 100%.
- Open **Biomes** from the title or pause menu. Travel 1,000 metres in the newest unlocked biome in Endless to reveal the next. Progress carries across rides. Falling through an opening earns no distance. Automatic travel starts in the newest enabled biome and rotates through the others. **Pin** keeps you in one landscape. Changes during a ride apply ahead of you.
- **Time trial** has a visible finish after 1,100 metres and stays dry in fixed daylight. The distance and clock continue across drops. Retry to race the same seeded route and compare times. **Saved trail** in the menu returns to the last saved course even after a reload. **Time trial** still starts a fresh seed. A replay compares each 100 m split with your best run on that seed. Older records without splits remain replayable. Beat the record to save the first set of splits.
- **Race ghost** is optional. Finish a solo time trial, then choose it from the results or main menu to ride against your best line. The mint ball fades when you overlap or take different hollows. Its progress marker and lead in metres still show the gap. Open **100 m splits** after the finish to see where you gained or lost time. Normal retries, **Saved trail**, Endless and Multi do not show a ghost.
- With **Ride announcements** enabled, a lane guide appears near openings. The light dot marks your ball and the dark band marks the opening. Stay clear to keep riding the current trail or steer into the opening to drop. In Endless, look for a local formation such as a blue hole, ice crevasse or fern grotto. Saved trials preserve the layout they were timed on.
- Steer with Left and Right or A and D.
- Hold Up or W to go faster. Hold Down or S to ease off. The ball keeps descending.
- Touch or press anywhere on the trail to place a faint joystick under your finger or pointer. Drag left or right to steer, up to accelerate or down to brake. A diagonal drag does both. Lift to release, then start again anywhere. A quick tap brings back the stats. Escape pauses and resumes on desktop. Use the speaker button for sound or open **Settings** for **Reduced motion**.

## Make a change

Open [Underbough Workshop](WORKSHOP.md) with `python -B tools/workshop.py` from the source folder. Use **Scenes** to edit the 17 landscapes, place models, inspect trail objects and listen to their sounds. **Project** includes controls for common changes, searchable source, an asset library and an isolated game preview for unsaved edits. Use `--cards 0 8` to refresh just those two journal views from the game. Use `--new-feature my-feature` for a new JS and CSS module that the builder includes automatically.

## Rebuild

All commands below run from the `game/` directory. Python alone can assemble
the game using the included WebAssembly module. Choose one output at a time.

| Command | Output | Use |
| --- | --- | --- |
| `python -B build-multi.py` | `dist/client/index.html` | Open directly or serve as a static page |
| `python -B build-multi.py --sites` | `dist/client/underbough.bin` and `dist/client/media/` | Worker or [offline Android wrapper](../android/README.md) |

The gameplay source lives in [engine](engine). To rebuild the engine, install
Blood 0.0.23, revision `5451f8f8`, store `ce5d0f30`, with the WebAssembly
linker. Put the compiler on `PATH` or set `BLOOD_BIN` to its executable.
Add `--compile` to either command. The packer checks the source and binary
hashes against `engine/wasm.json` and rejects stale builds.

## Hosting

The `--sites` option builds files locally. To self-host, deploy
`dist/server/index.js` as a Worker and bind `dist/client/` as `ASSETS`.
The generated `dist/server/wrangler.json` describes this layout. Run the Worker
before static assets so it can return the game as HTML at `/` and
`/index.html`. Room links and saves stay on your own origin.

For multiplayer, apply the SQL migrations in [drizzle](drizzle) in filename
order to your own D1 database and bind it as `DB`. Without that binding, the
game still loads and room requests return HTTP 503. If your hosting system
uses a project manifest, keep it in the ignored `.openai/hosting.json`.
The default build includes only the database binding name in that manifest.

Run `node tests/domain-routing.mjs` after the `--sites` build to check local
and custom origins in memory.


## Client packaging

The hosted game and Android wrapper use the shell and matching media directory together. The offline HTML embeds those same bytes. Only audio files provided locally enter the package. See [Scenery](SCENERY.md) to edit the procedural models.

## Source and assets

Blood runs the game clock, route and encounter rules, competition and Endless movement, contacts, shaft descent, camera motion, bot decisions, biome progression, weather, local records and ghosts. The competition integrator preserves the previous 32-bit rounding. Endless uses 64-bit state. Positions are metres, time is in seconds and forward is positive Z. The host at `src/blood.js` loads `src/underbough.wasm` once. Blood also computes the terrain profile, ball mesh, camera matrices, frustum and occlusion tests, packed mesh streams, lighting, shadow projection, instance groups, transparent ordering, draw commands and post-processing schedule. See [Rendering](RENDERING.md). The browser adapters implement DOM and input events, storage, network and audio I/O, procedural scenery scripts, the GPU binding and compatibility paths. GPU shaders use GLSL. The room service remains a separate Worker. The local HTML keeps its own browser storage origin. Existing live saves remain on their original domain.

`src/spatial-biomes.js` produces themed landmarks, flora and coarse silhouettes for the biome. The `spatial-*.js` modules build and draw the glazed ball, timber, redwoods, ferns, leaf banks, perched bird, water and hollow shaft in three dimensions. The renderer builds 16-metre sections a half-kilometre ahead, draws only contiguous finished trail geometry, and eases in newly generated scenery without distance fog in both rendering paths. It disposes old sections behind the camera and frees the upper course on landing. A single lower catch ramp is prewarmed as the ball approaches a hollow.

`src/sound.js` and `src/habitat-audio.js` synthesize ride audio by default. You can add your own [recorded effects](FOLEY.md) and [music](ASSETS.md#ride-music) before building. Music gets quieter in hollows. Mute, pause and retry work for all audio. `src/main.js` connects the controls and race timing to the simulation. The last solo trail keeps one best time, up to ten split times and a compact movement trace in this browser only. Starting a new trail replaces that record only when you finish. The trace is never sent to other players or leaderboards. Saving it needs at most 23,048 characters of path data, plus a small header. If storage is full, the game tries to keep the time and splits alone, and you can still race the ghost during the session. Generated terrain is not saved to browser storage.

Clouds, daylight, sunset and moonlight are drawn in the existing sky pass. The streamed crowns project a bounded canopy shadow tile. A night-specific fill keeps the tread, ceramic ball and shaft readable. Showers fade in and out, last 37–42 seconds and are always separated by at least 156 seconds dry. Time and weather stop when paused and continue seamlessly across hollows. No atmospheric layer obscures the geometry. Puddles follow the real tread triangles; their optical sky and treeline tint uses existing textures, with no reflection render target. Reduced motion keeps wet surfaces while suppressing moving ripples and particles.

Run `node tests/time-ghost.cjs` for private ghost rematches, saves, fall handling and split results. Run `node tests/biomes.cjs` for unlocking, settings, seed determinism and smooth transitions. Run `node tests/day-night.cjs`, `node tests/lighting.cjs` and `node tests/canopy.cjs` for changing daylight, the weather cycle and projected canopy, `node tests/puddles.cjs` for water retention, anchored meshes and effects cleanup, `node tests/hollow.cjs` for collision and course limits, `node tests/streaming.cjs` for generation and visibility bounds, `node tests/touch.cjs` for joystick input and cancellation, and `node tests/audio.cjs` plus `node tests/audio-modes.cjs` for audio cues, rotation and playback.

See [ASSETS.md](ASSETS.md) for the embedded textures, typefaces, audio sources and licences, and [DEVLOG.md](DEVLOG.md) for dated development history.
