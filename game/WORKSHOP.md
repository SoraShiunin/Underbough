# Underbough Workshop

Edit landscapes, trail objects, sounds, presets, source and assets in the same project. The workshop previews the game in memory and writes to the existing checkout. It never uploads or publishes anything.

## Blood gameplay

Run these local commands from the game directory. The list and status commands work without a compiler. The remaining commands need the compiler pinned in README.md.

~~~sh
python -B tools/workshop.py blood list
python -B tools/workshop.py blood status
python -B tools/workshop.py blood show race
python -B tools/workshop.py blood check
python -B tools/workshop.py blood test clock
python -B tools/workshop.py blood build
python -B build-multi.py
~~~

Edit gameplay in engine/*.blood. The list maps exported functions to files and includes content hashes for edit checks. The browser editor can save these files. Compilation is a separate local command. A build refreshes the module and its integrity record. The final command creates the offline client. Keep the package manifest, compiled file and integrity record out of draft edits.

## Agent commands

Run `python -B tools/workshop.py journey` with an operation. Output is JSON. The commands work without launching a browser or server.

```sh
python -B tools/workshop.py journey schema
python -B tools/workshop.py journey get regions.13
python -B tools/workshop.py journey get regions.13.sites.0
python -B tools/workshop.py journey set regions.13.handling.grip 0.68 --dry-run
python -B tools/workshop.py journey audit --region 13 --short
python -B tools/workshop.py journey audit --short
python -B tools/workshop.py journey catalog
python -B tools/workshop.py journey search UTraverse
python -B tools/workshop.py journey read src/journey-road.js
```

Pipe a JSON object of dot paths to `journey patch --expect SHA256` for one atomic edit to `src/journey-data.js`. Pass the revision returned by `get`. A patch replaces fields. To append an ornament, replace that site's `ornaments` list. Use `--dry-run` to validate before saving. For other source or assets use `read PATH`, edit the returned `value`, and pipe that same JSON record to `write`. This preserves the revision check. Assets use base64. Neither operation publishes.

```json
{
  "regions.13.sites.1.width": 1.06,
  "regions.13.sites.1.ornaments": [
    {"kind":"coral","size":1.1,"x":-8.6,"z":-3,"turn":1.7}
  ],
  "regions.13.handling.current": 0.51
}
```

- Region order and the three discovery slots per biome are save identifiers. To reuse an assembly set its `form` to the biome index and `variant` to the local model index. The shape code is in `sites-*.js`. Its frame follows the trail, and `G` places feet on visible ground triangles. The editable brig is baked through the local Blender bridge into `src/brig-pack.js`.
- Region fields control the material, wildlife, weather event, handling, course and reward. Global `route`, `camera`, `interaction`, `events`, `render` and `rewards` hold shared parameters. The rider and discovery book only advance during a solo Endless ride. Time Trial and multiplayer retain their existing WebAssembly physics.
- `audit` loads game geometry with Node and seed 137. It reports both mesh budgets, non-finite vertices, unsupported component groups and bank placement gaps. The float check uses welded faces, terrain heights and overlapping support bounds. Very small pieces produce warnings. A clear result cannot rule out every unsupported part on every random seed. Foliage counts compare the same three far cells per biome with the panel optimization off and on. They measure triangles, not FPS.
- Geometry changes through `journey patch` and `set` run the audit automatically. Use `audit` directly for changes to model or renderer source. The JSON configuration and all runtime files are also in the existing Workshop catalogue.
- Run the full audit after changing the Blender board, foliage sockets or distance rules. `habitatMeshes` covers the 21 packed families at all three distances with both texture sets. `maxHabitat` gives the far, middle and near triangle counts after the client adds foliage. `clearingMeshes` checks each region's reserved landmark cells. `maxClearing` gives near and far counts. The audit compares the tall vegetation vertex by vertex across both distances. The small verge plants can fade separately.
- For a landscape edit, use `journey read src/spatial-understory.js` for reservation planting, `src/spatial-world-shaders.js` for ridge and rock materials, `src/spatial-habitats.js` for placement and socket growth, and `src/sites-*.js` for the individual landmarks. Replace `src/habitat-pack.js` only with a verified bake of the editable habitat scene.

### Landscape and model detail

- For rain, use `journey read src/spatial-effects.js` and edit `rainStyle`. Length, variation and clearance are in metres. The three sample budgets cover desktop, touch and software rendering. Keep `limit` at or below 112 visible drops per frame. `src/biome-worlds.js` sets each habitat’s drizzle response and `src/landscapes.js` supplies wind. Run `node tests/rain.cjs` to check the surface, motion, and draw limits.
- For airborne particles, use `journey read src/spatial-effects.js`. Tune `airStyle` for clearance in metres, opacity and when falling seeds start fading. Each row of `air` sets the shape, travel, size, colour and visitor for one biome. Use the `airFade` draw option on new airborne meshes so the closest edge fades before it reaches the camera, including in Freecam. Keep the sunlight haze in `scatterAir` in `src/spatial-world-shaders.js` tied to the broad canopy shade. Run `node tests/air-clearance.cjs` to check both detail levels, zoom and reduced motion in all 17 biomes.
- For trail edges, use `journey read src/spatial-trail.js`. `U_VERGE_WIDTH` gives each biome its transition width in metres. `uTrailMargin` varies the width by side and distance. Keep the outer tread and first bank coincident, including angular hollow rows. Tune the soil mix in `routeSkin` in `src/spatial-world-shaders.js` and planting distance in `vergeGap` in `src/spatial-understory.js`. Run `node tests/trail-blend.cjs` to check the joins across all 17 biomes.

- Adjust `ridgeRelief` (0–50 metres), `ridgeDetail` (0–1.6) and `ridgeTint` (six lowercase hex digits) in `src/landscapes.js`. They affect outer terrain height, surface and horizon detail, and the colour of the foothills. For an isolated change, start from `journey read src/landscapes.js` and preserve the returned revision on write.
- In `regions.I.sites.J.ornaments`, the packed ground forms are `frond`, `rush`, `rosette`, `spar`, `talus`, `basalt`, `sponge` and `cap`. Each instance has a signed bank offset `x`, a longitudinal offset `z`, a uniform `size` in metres and a rotation `turn` in radians. Retrieve the current list before replacing it. The field frond uses the Blender fern. The original procedural `fern` remains available.
- The attachment point for `bracket` is the contact with bark. For `catkin` it is the hanging stem. Adjust the landmark anchors in `src/sites-grove.js` and the reusable ones in `src/spatial-habitats.js`. Folded leaf sprays use the existing foliage sheets. Both shadow and colour rendering share the same root positions.
- The local editable board is `Underbough-Field-Details.blend`. The Underbough stdio bridge's `inspect_detail` and `bake_detail` operations read it and pack `src/field-details.js`. Preserve the ten object names, origins and colour layers. Edit the board before rebaking. The packed file is sufficient for the browser build.
- After geometry edits run `python -B tools/workshop.py journey audit --short`. Use `python -B tools/workshop.py --cards all` for fresh menu views, then `python -B build-multi.py` to update the existing game in place.

## Change a landscape

From the checkout, run `python -B tools/workshop.py`. On the owner's PC the **Open Underbough Workshop** launcher beside the work folder runs the same command. Use `--read-only` for preview only or `--no-open` to print the local address. No package install is needed for the editor.

1. Pick a biome, then **Trail view** or **Journal view**. Drag in the scene to look around. The camera, ball visibility, play state and time of day are preview controls.
2. Change the sun, mist, shade, colours, wind, horizon or ground cover. **Show saved** compares the current draft with the last saved scene. Press **Capture** to download a JPEG of the view.
3. Under **Models**, choose one of the 17 placeable models and use **+ Place**. Adjust side, offset, distance, spacing, scale and rotation. The game places the model on the local surface. Keep it clear of the lane and check both directions for overlaps. Each biome supports four additional repeating placements. They are scenery and have no collision or scoring effects.
4. Use **Undo** or **Redo** to step through changes. **Reset scene** restores the selected scene. **Save to source** (Ctrl+S) writes all edited landscapes to [src/landscapes.js](src/landscapes.js). Drafts live in this tab until saved. The editor refuses stale writes if someone else changes this file.
5. The preview watches source changes. **Reload game** reloads the scene without discarding the draft. The header's close button stops the local service. Closing the tab lets it exit after four minutes without a request.

The editor binds to 127.0.0.1 on a random port. It has no public endpoint. Its controls, preview camera hook and source writer are absent from the published client.

## Change a trail object or its sound

1. Open **Scenes → Objects** and choose a biome. Choose **Barrier**, **Debris**, **Slick**, **Opening** or **Landing**. Object view frames a specimen in an isolated Freecam cell. Landing uses the opening as a visual reference. You can fly around or change the light.
2. Select a shape to copy its saved palette, then adjust the body, edge and detail size. The riding route still determines the footprint. Shape changes also select the family of fragments thrown up on contact.
3. Pick a sound material or press **Match shape**. The play button auditions one hit at fixed strength without pitch jitter. Tap **Take 1 of 2** to hear the other recording. The game alternates takes while riding. A custom recording has one take. Adjust pitch in semitones, volume and decay. Volume zero mutes the cue. A real hit responds to the rider’s speed.
4. **Import sound** accepts a browser-decodable recording from 20 ms to 2 seconds, up to 4 MiB. The browser mixes it to 24 kHz mono, normalizes it and stores the samples with that object. The project limit is 3 MiB of encoded custom cues. Use audio you have rights to publish. **Use material** removes the recording. The sound controls remain local until saved.
5. Compare using **Show saved** and **Show draft**. Click play again to hear the selected side. **Copy object** and **Paste** transfer the same type to another biome. **Reset object** affects one group. **Reset scene** restores the whole biome. Use **Save to source** to persist edited scenes.
6. For finer work, **Edit shape code** jumps to the mesh function and **Edit sound design** opens the selected material’s speed, brightness, weight, detail and five pairs of layer selectors. Choose a main sound and a detail sound for each contact type. The fixed course uses Redwood’s obstacle style. Existing journal progression, the simulation, contact locations and saved records are independent of these settings.

## Ride music

Replace a track under `assets/audio/` with a stereo MP3 of the same name. The catalog reads `build.SOUNDS` for both Workshop previews and the offline game. Set levels in `FOREST_MUSIC` and order in `FOREST_RUN_ROTATION` in `src/sound.js`. The two timing constants control the overlap and how early the next decode starts. The menu has a separate loop. Keep long ride edits near two minutes or less to bound decoded audio memory. See [the music edits](ASSETS.md#underbough-ride-music) for levels and source timings. Use `node tests/audio-modes.cjs` to check the sequence.

## Edit the game and its assets

Choose **Project**, then type a file name or topic. **In code** searches source text across the game and jumps to matching lines. **Drafts** shows edits still open in this tab. Ctrl+P opens file search. Ctrl+F finds text in the current source.

| What to change | Where to start |
| --- | --- |
| Ball paint and patterns | **Ball finishes**. Choose a preset and drag the actual mesh to turn it. Existing player choices take priority over new defaults. |
| Menus, copy, colors, HUD and touch opacity | **Text & buttons**, **Theme & HUD** and **Menu behavior** |
| Camera and particle settings | **Ride camera & effects** and **Freecam flight** |
| Lighting, atmosphere and palettes | **Time of day**, **Biome palettes**, **Material palettes** and **Scenes** |
| Impact levels, sound materials, score and environmental mix | **Impact sounds** and **Music & ambience** |
| Handling, timing, course generation and bots | **Handling & impacts**, **Course generation**, **Time Trials** and **Bot pace** |
| Shared impact and rolling sounds | **Field recordings**. Read the [source credits and editing notes](FOLEY.md) before publishing a replacement. |
| Textures, journal images, music, font files and meshes | **Artwork**, **Journal & title**, **Sound files**, **Typography** and the packed models in **Scenery** |

**Controls** edits recognized literals in place. **Source** edits the underlying file. Files without dedicated controls open directly in Source. **Show saved** is a read-only comparison. For shared field recordings, choose a browser-decodable sound from 20 ms to 2 seconds. The editor converts it to a 24 kHz mono WAV. Other assets need a same-format replacement. Inspect or play it and save only when ready. Each input has a 4 MiB editor limit. The regular packer also enforces narrower limits on certain resources.

**Preview game** assembles current client drafts together in memory. The isolated window has its own temporary storage, a disconnected network and desktop and phone layouts. Choose **Show saved** there to restart from disk. Closing it clears that preview. Multiplayer services and uncompiled Blood changes cannot run inside it.

**Save file** (Ctrl+S) writes the selected input only. Each change is checked against the revision originally opened, then written by atomic replacement. A stale write leaves the on-disk file intact. Use **Reload file** to accept external edits after preserving any draft you need. Finish either the raw landscapes file or the scene controls before editing the other. When Node is present, saves also check JavaScript syntax without running the script.

The library includes the game inputs and feature modules. The build tools, Workshop server, pinned engine, credentials and publishing settings stay outside the editor. Only use trusted code. The scene preview loads saved project JavaScript. Rebuild saved Blood changes with `python -B tools/workshop.py blood build`. Check online worker changes separately. Use the existing Blender workflow to update the editable source of baked models.

## Refresh pictures after a change

Each journal picture corresponds to the biome's `view` in [src/landscapes.js](src/landscapes.js) and the shared `journalView()` in [src/freecam.js](src/freecam.js). The camera hides the ball and freezes the clock for photography. Silvercanopy uses night. Keep biome order and names in sync with [src/biomes.js](src/biomes.js) to preserve existing player data.

```sh
python -B tools/workshop.py --check
python -B tools/workshop.py --cards 0 8
python -B tools/workshop.py --cards all --check
```

The middle command updates only Redwood Trails and Bamboo Hollow. The first two digits of each filename under `assets/menu` give its ID. Replace the numbers with `all` after a change to the whole renderer. Adding `--check` compares without writing and returns a nonzero exit code for differences. Compare on the same GPU and browser as rendering can differ across devices.

Pictures use Chrome with WebGL2, Node, Playwright and sharp from the local development environment. The capture command opens one disposable offline browser. It renders from source, resizes the 1440 × 810 views to 624 × 351 WebP and updates only changed pictures. It does not create another game build.

## Add a feature

Choose **Project → + Feature** and enter `trail-flowers`, or run `python -B tools/workshop.py --new-feature trail-flowers` once. Open the two files created under `src/features/trail-flowers/`. Existing feature folders are protected against overwrite.

- **feature.js** runs once, before main, with the live `shell` and `world` elements in scope. Use a unique element ID. Keep effects scoped to the views that need them and stop animation when hidden.
- **feature.css** is optional. The starter style limits the layer to the title. Follow `#shell[data-view=title]` or another existing view, respect reduced motion and leave steering input alone.
- [Trail light](src/features/trail-light/feature.js) is a working example. The builder finds local modules in alphabetical order and embeds them at build time. There is no remote plugin loader. Only add trusted source code.

For a new 3D model use the existing editable Blender source and packed mesh pipeline. Register the model's real footprint and renderer before making it available in [tools/scene_data.py](tools/scene_data.py). New rides, collision rules or unlocks need normal game code and separate review.

## Prepare a release

Run `python -B tools/workshop.py --check` to validate all landscapes and list detected modules. Run `python -B build-multi.py` to refresh the single release output. Review the diff, changed views and performance. Publishing is a separate step on the existing Site.
