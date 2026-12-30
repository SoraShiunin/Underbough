# Underbough workshop

Edit the Blood source directly. Each platform uses the same gameplay files. The Android packer selects its platform modules by filename, excluding the Windows main entry and files ending in `_windows.blood`. Keep shared logic in `engine`. Use the same namespace and types in each adapter.

| Change | Edit under `engine` |
| --- | --- |
| Start, pause, replays, race and input actions | game.blood, session.blood, menu_actions.blood |
| Ball movement, collisions, jumps, timing | ride.blood, rider.blood, contacts.blood, contacts_native.blood, steering.blood, clock.blood |
| Hollow entry, tunnel and landing | passage.blood, shaft.blood, contacts_native.blood |
| Routes, forks, biome transitions and surfaces | roadmap.blood, sections.blood, terrain.blood, ground.blood, biomes.blood |
| Plants, bark, roots, rock and landmarks | habitats.blood, trees.blood, bark.blood, geology.blood, landmarks.blood |
| Mesh primitives, UVs and material tiles | geometry.blood, mesh.blood, materials.blood, surface_pixels.blood, relief.blood, device_material.blood |
| Light, fog, sky, scenery, animals and precipitation | atmosphere.blood, panorama.blood, sky.blood, graphics.blood |
| View distance, upload schedule, detail tiers and draw order | corridor.blood, streaming.blood, stage.blood, lens.blood |
| Ball presets, patterns, paint and editor | glazes.blood, ceramic.blood, pigments.blood |
| Camera and instant replay | camera.blood, flight.blood, replay.blood |
| Unlocks, discoveries, progress and settings | book.blood, profile.blood, journal.blood, expedition.blood |
| Time trials, ghosts, local rivals and LAN | race_log.blood, ghost.blood, league.blood, bots.blood, rooms.blood |
| Typography, navigation, touch controls and HUD | menu.blood, menu_layout.blood, menu_draw.blood, menu_elements.blood, letterpress.blood, trailhead.blood, fieldbook.blood |
| Impact samples, atmospheric beds and rotating music | soundstage.blood, sound_windows.blood |

## Editing rules

A trail cell spans 16 metres. Keep placement seeds independent of mesh detail and use the same ground projection for geometry and physics. The streamed cache distinguishes route editions, depths and biome changes. A descending rider starts preparing the next trail inside the hollow.

Keep portrait and landscape hit zones in the shared menu layout. The Android directory supplies EGL/GLES, input, sound, image loading, font coverage, save import and socket bindings. Check the corresponding bindings on all three platforms when changing a shared signature.

### Surface detail

Tune ground patterns in `surface_pixels.blood`, the bark and foliage atlas in `bark.blood`, and the four repeating stone families, water ripples and trail response in `relief.blood`. Keep the integer offset of 512 in the U coordinate of stone and passage vertices. This selects relief for mapped surfaces within mixed scenery batches without shifting the repeating tile. The reef horizon samples the same limestone used by the seabed.

The native adapter uses filtered colour tiles. The browser packer selects `web/device_material.blood` to derive a two-channel slope texture on upload, bake a shared light field and pass the current sky to WebGL. Use `stage.blood` to tune material response and `panorama.blood` to tune ridges and their depth overlap. The same extinction distance controls far colour submissions and the end of the fade. Shadows keep their own range. Preserve tile seams and placement seeds across detail levels.

### Browser

The Blood packer in `web/pack` stages the shared engine, Android graphics commands, font atlas reader, legacy save decoder and browser-specific Blood modules. Keep platform choices in the Blood adapters. The entry points in `web/web.blood` create, step, inspect and release the game. Change input and gestures in `web/window.blood`, save migration in `web/browser_store.blood` and race storage in `web/browser_races.blood` and `web/browser_daily.blood`.

Keep JavaScript confined to browser APIs. `player.js` owns the page lifecycle, frame scheduling and raw events. `driver.js` maps the graphics calls to WebGL 2. `resources.js` handles file loading, image decoding and local storage. `web_sound.js` decodes and queues audio for Web Audio. Rebuild with the browser packer after changing any adapter or resource.

The Android journal atlas in `assets/type/journal.uaf` is compressed alpha coverage and advance widths. To regenerate it, use the OFL typefaces as static TrueType instances, Hanken Grotesk at weight 600 and Fraunces at weight 660 with optical size 44. Run `blood run alphabet.main -- HankenGrotesk.ttf Fraunces.ttf journal.uaf` from `alphabet` and replace the atlas under `assets/type` with that result.

Use the regression that covers the change. The recorded motion fixtures cover speed, jumping and descents. The native menus exercise hit targets, unlock gates, movement controls and LAN entry. The packer rejects missing Android metadata or an invalid native library.
