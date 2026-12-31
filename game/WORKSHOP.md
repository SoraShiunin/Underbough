# Underbough workshop

Edit the Blood source directly. Each platform uses the same gameplay files. The Android packer selects its platform modules by filename, excluding the Windows main entry and files ending in `_windows.blood`. Keep shared logic in `engine`. Use the same namespace and types in each adapter.

| Change | Edit under `engine` |
| --- | --- |
| Start, pause, replays, race and input actions | game.blood, session.blood, menu_actions.blood |
| Ball movement, collisions, jumps, timing | ride.blood, rider.blood, contacts.blood, contacts_native.blood, steering.blood, clock.blood |
| Hollow entry, tunnel and landing | passage.blood, shaft.blood, contacts_native.blood |
| Routes, forks, biome transitions and surfaces | roadmap.blood, sections.blood, terrain.blood, ground.blood, biomes.blood |
| Scenery sequences, companion planting and grounding | compositions.blood, ecology.blood, garden.blood, ground.blood |
| Reusable models, shape variants and distance cuts | library.blood, silhouettes.blood, trees.blood, streaming.blood |
| Plants, bark, roots, rock and landmarks | habitats.blood, trees.blood, bark.blood, garden.blood, geology.blood, landmarks.blood, nurse_log.blood |
| Mesh primitives, UVs and material tiles | geometry.blood, mesh.blood, materials.blood, surface_pixels.blood, relief.blood, device_material.blood |
| Light, fog, sky, scenery, animals and precipitation | atmosphere.blood, horizon.blood, panorama.blood, sky.blood, graphics.blood |
| View distance, upload schedule, detail tiers and draw order | corridor.blood, streaming.blood, stage.blood, lens.blood |
| Ball presets, patterns, paint and editor | glazes.blood, ceramic.blood, pigments.blood, turntable.blood |
| Camera and instant replay | camera.blood, flight.blood, replay.blood |
| Unlocks, discoveries, progress and settings | book.blood, profile.blood, journal.blood, expedition.blood |
| Time trials, ghosts, local rivals and LAN | race_log.blood, ghost.blood, league.blood, bots.blood, rooms.blood |
| Typography, navigation, touch controls and HUD | menu.blood, menu_layout.blood, menu_draw.blood, menu_elements.blood, letterpress.blood, trailhead.blood, menu_atmosphere.blood, fieldbook.blood |
| Trail marks, spray and loose grains | traces.blood |
| Sky events, sighting credits and Freecam skies | encounters.blood, sky_journey.blood, sky_display.blood, fieldbook.blood |
| Impact samples, atmospheric beds and rotating music | soundstage.blood, sound_windows.blood |

## Browser scenery

Start with Redwood Trails (biome 0) when changing a scenic sequence. Keep the entrance, focal point and exit on one section seed. Use ecology.blood to reserve the trail, water and landmark clearances. Keep each variant's outline, origin and tint consistent across the three detail levels.

The browser packer substitutes web/parallel.blood for the native engine/parallel.blood. Both the worker and immediate browser path use the same Blood generators. Keep the request layout and bounds in sync with web/trail.js, and the 12-float instance layout with web/driver.js. The browser owns buffer uploads and instanced draws. Change sun coverage and cache policy in web/device_material.blood and preserve the matching depth transforms in the driver.

Tune woodland depth per bank with `BANK_STOCK` and `BANK_TOP` in ecology.blood. The original foreground plants are placed first. New ranks share the same clearance and water tests. Preserve the 42-root limit and the 48-transform browser packet, which includes room for companions. Keep the two compose_section passes mutually exclusive so tree arches use the bark and leaf atlas once.

In streaming.blood the visible deadline includes the blended visibility radius, camera travel and an overhang margin. Keep the ordered pass through this whole window before deferring work. Only the extra reserve beyond it can wait on an unfinished worker packet.

Keep the three matching plant cuts plus the shared far silhouette in silhouettes.blood. Each worker prototype key is four times the plant key plus its cut (0–3). Cut 3 shares four silhouette variants per biome. Keep the key and variant math synchronized in web/parallel.blood, web/trail.js and web/driver.js. The color and two shadow passes each retain their own transform buffers. Only exact packed vertex matches may share indices.

In stage.blood, pace_forward interpolates the displayed forward coordinate and roll over uneven browser callbacks. Keep the unfiltered rider for steering, collisions, streaming, records and race timing. Reset the presentation state on cuts, impacts and focus changes.

For the browser, nursery_partition separates solid atlas triangles from cutouts once per near and middle prototype. Pass the split as a vertex count through both template upload paths. Keep the two spans disjoint. stream_canopy draws the solid portion before the vista and device_grove_paint finishes the remaining span after timber. Both shadow windows and distant silhouettes consume the full mesh once. Run the nursery colour spans test after changing the atlas or prototype layout.

For terrain occlusion, occlusion.blood projects shared bank edges into 24 slope intervals. Empty intervals preserve visibility. The browser packet contains the camera and cut distances, 64 zero-padded group handles, then 96 floats for the intervals. Test with the streamed trail crest cases when changing the ground profile. Never use an eye occlusion decision to remove a light caster.

For a new trail prop prefer an existing sheet (bark and leaves, garden or the matching mineral family). Keep mixed ground seams and transparent water in their original order. The browser's ub_draw_sheet consumes only packed, lit meshes with 32 bytes per vertex. Split a run before changing material, shader flags or adjacent terrain textures.

## Editing rules

A trail cell spans 16 metres. Keep placement seeds independent of mesh detail and use the same ground projection for geometry and physics. The streamed cache distinguishes route editions, depths and biome changes. Keep the original contact equations for recorded rides. Use `ground_pin` and `ground_contact` to align visible objects with the triangles between samples.

### Landmark materials and frame pacing

Use `lm_timber` in `landmarks.blood` to choose between the tree atlas and the stone batch for a whole station. Both `streaming.blood` and `web/parallel.blood` must route it once. The Lantern uses direct panel UVs and masked ferns. Other timber landmarks tag branch and rind coordinates before `wood_tex`. Run the landmark tests on both cuts when editing the openings or adding variants. Use `compositions.blood` for the smaller spans between stations, `geology.blood` for weathered cap profiles and `horizon.blood` for the distant ridge.

In the browser, keep the opaque prefix from `nursery_partition` identical for sun depth and colour. Test stem and crown bounds separately in camera space. Keep the masked leaves in their original blend order. Use the current receiver planes only for the near shadow pass so that turning never reveals missing shadows in a cached distant tile.

### Biome art direction

- Edit `VALLEY_CURVES` in `engine/roadmap.blood` as four pairs of seven height keys, 30 m apart. Keep both ends at zero. Each section picks a profile and facing from its seed. Keep changes outside the playable banks. `eco_cell` in `engine/ecology.blood` samples the same curves for plant groupings. Tune `ECO_BAY` for opening width and `ECO_CADENCE` for spacing.
- Use `scenic_trace` and `scenic_margin` in `engine/compositions.blood` to replace approach clusters with abandoned structures, timbers or stonework. Keep the same seed and contact points across detail cuts. Edit roots and culms in `engine/trees.blood` and geological deposits in `engine/geology.blood`.
- Tune `TRAIL_FILL` in `engine/stage.blood` and the light field in `web/device_material.blood` for shade. Use `engine/ground.blood` for bank texture coordinates and snow, `engine/surface_pixels.blood` for cedar and `engine/relief.blood` for surface coatings. Coating 0.5 selects clear ice beneath frost.
- `engine/traces.blood` recycles the tread strips for silt and wakes. Edit airborne motion in `engine/atmosphere.blood`, the chase rig in `engine/camera.blood` and rolling, turning and directional ambience in `engine/soundstage.blood`. Keep sound loops bounded and preserve the fallback for builds without recordings.

### Browser frame budget

Use `?fps=1` for the optional ride meter. It displays the rate of submitted frames, longest animation interval over the last sample and current 3D resolution as a percentage per axis. The meter does not observe physical display presentation. A 60 Hz frame has 16.67 ms available.

Tune `web_scene_level` in `web/web.blood`. Keep the animation clock independent of GPU measurements. Use nonblocking GPU samples where supported, fall back to sustained frame intervals and recover resolution gradually. The scene uses the original direct path at full resolution and a filtered render target only under sustained pressure. Keep `device_resolve_scene` between world drawing and the native-resolution overlay. Never feed the reduced raster size to the camera, placement, mesh selection, shadow atlas, UI or pointer coordinates.

### Streaming and descents

`stream_advance` builds ground, groves, undergrowth and obstacles in phases. Only replace an old cell with a complete one. Use the independent caster range in `corridor.blood` even if an object is outside the camera. Browser uploads validate handle and size without a blocking GPU error query per batch.

The upper trail stays visible while `stream_landing` warms a second ring. Keep the entrance camera and aspect ratio through the rim. Once `passage_below` clears the lens, swap rings and rebase eye, aim and ball together. Keep the tunnel walls in the original coordinates and retire the upper ring gradually. Change the descent in `passage.blood` and its integration in `stage.blood`.

Keep portrait and landscape hit zones in the shared menu layout. The Android directory supplies EGL/GLES, input, sound, image loading, font coverage, save import and socket bindings. Check the corresponding bindings on all three platforms when changing a shared signature.

### Trailhead and discoveries

The title and first Endless descent share the same route, atmosphere and opening station. Keep the two viewpoints on the same ball when changing the launch blend in `stage.blood`. The timer and score start with the run. Freecam uses its own clock for staged skies. Press Enter or tap Sky event to toggle the local spectacle. Only the active Endless rider can record a sighting. The seven stable bits in `skies.ub` follow the effect order in `sky_journey.blood`. Keep the main 117 and 120 byte profiles readable and preserve unknown records.

Keep live paint on the turntable until Equip ball. The outer Cancel restores the equipped ball and the pigment sheet restores its own starting colour. Tweak the spin in `turntable.blood` and the matching pointer bounds in `menu_layout.blood`. In portrait, the journal loads the five visible rows as you browse.

### Surface detail

Tune ground patterns in `surface_pixels.blood`, the bark and foliage atlas in `bark.blood`, and the four repeating stone families, water ripples and trail response in `relief.blood`. Keep the integer offset of 512 in the U coordinate of stone and passage vertices. This selects relief for mapped surfaces within mixed scenery batches without shifting the repeating tile. The reef horizon samples the same limestone used by the seabed.

The native adapter uses filtered colour tiles. The browser packer selects `web/device_material.blood` to derive a two-channel slope texture on upload, bake a shared light field and pass the current sky to WebGL. Use `stage.blood` to tune material response and `panorama.blood` to tune ridges and their depth overlap. The same extinction distance controls far colour submissions and the end of the fade. Shadows keep their own range. Fit both directional shadow maps in `web/device_material.blood` and keep leaf motion and alpha coverage identical in the depth and colour passes of `web/driver.js`. Native builds and browsers without a usable depth target use projected shadows. The browser evaluates a single sphere shadow on the same receivers as the sun maps. Keep the projected marble disabled whenever those maps are active.

Use `road_field` for the shared transition between biomes. The incoming material weight travels in opaque terrain vertex alpha on WebGL. Use `device_neighbor` only for visible overlapping cells and clear it before other draws. Keep texture phases, normals and ground positions identical at shared edges. Split stone and tread texture preparation across rows using `stone_step` and `material_step`.

Use `garden.blood` for the five illustrated foliage sheets, root placement and tip flex. Keep `garden_atlas` aligned between the two material adapters and include any new sheets in both packers. The native renderer resamples into a shared atlas. WebGL uploads each original straight to the texture. Fine foliage and the hollow redwood arch share the existing streamed cells.

The browser material probe carries the sky colour, moisture, canopy light and current. Salt brine reflects the mountain strip with a direction lookup. Wet tracks use the same sky while they drain. Solar direction and event intensity are computed in Blood. Keep the probe width in `web/device_material.blood` and the WebGL uniform upload in sync.

### Controls and atmosphere

Keep `menu_dispatch` release checks in sync with `web/window.blood` and the native windows. The touch stick uses a circular dead zone and backing pixels per CSS pixel from the high bits of the browser input flags. Steering cannot reveal an invisible button. A second thumb can tap a visible pause button. Keep announcements opt-in and match the HUD opacity.

Use `air_lens` to protect the camera, including the extent of each effect and Freecam zoom. Retain the gap above water and rendered banks. Tune coastal spray and desert grit with `air_margin` in `atmosphere.blood`. Keep both clear of the full tread at splits. Cloud Tide uses `sky_tone` in `sky_journey.blood` and distance fog in `stage.blood`. Keep the camera path free of mist geometry. In the WebGL material, sample dapple at the receiving surface and use distance and sun angle for the warm horizon.

The sound stage shuffles bird calls, suppresses repeated contacts and decodes recordings as needed.

### Browser

The Blood packer in `web/pack` stages the shared engine, Android graphics commands, font atlas reader, legacy save decoder and browser-specific Blood modules. Keep platform choices in the Blood adapters. The entry points in `web/web.blood` create, step, inspect and release the game. Change input and gestures in `web/window.blood`, save migration in `web/browser_store.blood` and race storage in `web/browser_races.blood` and `web/browser_daily.blood`.

Keep JavaScript confined to browser APIs. `player.js` owns the page lifecycle, frame scheduling and raw events. `driver.js` maps the graphics calls to WebGL 2. `resources.js` handles file loading, image decoding and local storage. `web_sound.js` decodes and queues audio for Web Audio. Rebuild with the browser packer after changing any adapter or resource.

The Android journal atlas in `assets/type/journal.uaf` is compressed alpha coverage and advance widths. To regenerate it, use the OFL typefaces as static TrueType instances, Hanken Grotesk at weight 600 and Fraunces at weight 660 with optical size 44. Run `blood run alphabet.main -- HankenGrotesk.ttf Fraunces.ttf journal.uaf` from `alphabet` and replace the atlas under `assets/type` with that result.

Use the regression that covers the change. The recorded motion fixtures cover speed, jumping and descents. The native menus exercise hit targets, unlock gates, movement controls and LAN entry. The packer rejects missing Android metadata or an invalid native library.
