# Underbough workshop

Edit the Blood source directly. Each platform uses the same gameplay files. The Android packer selects its platform modules by filename, excluding the Windows main entry and files ending in `_windows.blood`. Keep shared logic in `engine`. Use the same namespace and types in each adapter.

| Change | Edit under `engine` |
| --- | --- |
| Start, pause, replays, race and input actions | game.blood, session.blood, menu_actions.blood |
| Ball movement, collisions, jumps, timing | ride.blood, rider.blood, contacts.blood, contacts_native.blood, steering.blood, clock.blood |
| Hollow entry, tunnel and landing | passage.blood, shaft.blood, contacts_native.blood |
| Routes, forks, biome transitions and surfaces | roadmap.blood, sections.blood, terrain.blood, ground.blood, biomes.blood |
| Plants, bark, roots, rock and landmarks | habitats.blood, trees.blood, bark.blood, geology.blood, landmarks.blood |
| Mesh primitives, UVs and material tiles | geometry.blood, mesh.blood, materials.blood, surface_pixels.blood |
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

Keep portrait and landscape hit zones in the shared menu layout. The Android directory supplies EGL/GLES, input, sound, image loading, font coverage, save import and socket bindings. Change the corresponding binding on both targets when changing a shared signature.

The Android journal atlas in `assets/type/journal.uaf` is compressed alpha coverage and advance widths. To regenerate it, use the OFL typefaces as static TrueType instances, Hanken Grotesk at weight 600 and Fraunces at weight 660 with optical size 44. Run `blood run alphabet.main -- HankenGrotesk.ttf Fraunces.ttf journal.uaf` from `alphabet` and replace the atlas under `assets/type` with that result.

Use the regression that covers the change. The recorded motion fixtures cover speed, jumping and descents. The native menus exercise hit targets, unlock gates, movement controls and LAN entry. The packer rejects missing Android metadata or an invalid native library.
