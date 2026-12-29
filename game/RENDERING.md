# Underbough rendering

Run `python build-multi.py` from the project root. Open `dist/client/index.html` in a browser. The client includes the renderer, shaders and art. It makes no requests to a third-party library host.

## Freecam

The title picker makes a standalone biome plan with seed 137 and places the ceramic ball eight metres into the trail. The picker never writes to the unlock journal. A paused solo Endless visit borrows the current terrain and contact window and keeps the rider stopped. Its detail buffers and effects belong to a separate view. On exit, the view releases only the meshes it created and returns the renderer to the title or pause screen.

The camera flies within 40 m of the ball. It can cross scenery. A vertical query against the existing rendered trail and bank triangles maintains 23 cm of clearance even at the edge of the sphere. The floor is suspended during an active drop between layers. The view prepares cells on either side of the starting station, including uphill of the start, using a bounded work queue. The camera frustum selects visible geometry independently of the shadow projection. After the first visit outside the starting biome, the general material stays available for other regions.

Animation and solar phase have separate clocks. The sun can be moved while the wind, water, animals and particles are frozen. When a frozen camera settles the renderer stops requesting frames. Input, resizing, visibility changes and WebGL restoration wake it. Time Trials and multiplayer do not offer Freecam.

## Scenery and cost

`spatial-habitats.js` places the [Blender families](BLENDER-PROPS.md) on the generated banks. `spatial-understory.js` adds nearby foliage, rock fragments, shoreline foam and the hollow trunk. Small plants occupy the tail of a cell's vertex range so distant draws can omit them. Placement streams are independent of rider contacts. The terrain carries separate distance layers into the sky pass, which follows the local grade and opens at the sea.

The camera can pass the end of one 16 m cell before it passes the cliff or arch rooted there. Keep six cells of lightweight placements behind the eye and retain a short tail of terrain and foliage for WebGL2 shadows. Freecam keeps the same margin in both directions. A changed biome plan only replaces arrangements with a different stamp. When a future arrangement changes, its predecessor fades over 1.35 seconds.

Redwood at the title has no progression plan. Its scenery stamp matches a single-biome Redwood ride so an identical forest is never drawn twice. The title and a freshly prepared ride settle the reveal clocks of their existing rows before presenting the first frame. Rows streamed during travel still use their own clocks.

A placed sculpture keeps one resolution throughout the approach. [Blood](engine/corridor.blood) uses the rider's speed between 8 and 37 m/s to set how many rows to prepare. The first number in each column is the launch value. The second is the target at top speed. A row covers 16 m of trail or 48 m of valley.

| Rendering path | Detailed scenery | Trail surface | Distant terrain and trees | Valley | Visible tree range | Visible horizon |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Standard WebGL | 240–320 m | 304–384 m | 688–816 m | 816–960 m | 200–256 m | 616–712 m |
| Touch or constrained WebGL | 208–272 m | 272–336 m | 624–720 m | 768–864 m | 176–220 m | 560–624 m |
| Software | 160–192 m | 224–256 m | 560–624 m | 672–720 m | 136–156 m | 520–552 m |

Extra rows are prepared between ordinary terrain updates. The shortest reserve gets priority. The first upload, which may be a ground and tree pair, ends that frame's preparation. Braking lets the rider catch the prepared rows without restarting a fade. Visible ranges grow continuously into finished terrain and can take several seconds to reach the new target. Title scenes and catch ramps still warm the launch reserve. Freecam keeps its own bounds.

The last two columns use the eye at full fidelity. The Workshop's `render.farLimit` caps the Endless horizon. Adaptive rendering can shorten visible ranges without discarding prepared cells. Small plants and landmarks have separate fades. All cells around a hollow change ground resolution together.

The sign of a draw's `coverage` selects which end of a deterministic per-pixel sequence to use. For two versions of the ground, weights `w` and `w-1` give every pixel to exactly one version. A separate silhouette first blends against the scene. After 82% strength, the renderer gradually gives its pixels opaque depth and blends only the remainder. The shadow pass receives the original weight once. The Blood WebGL2 depth passes skip texture and coverage tests for fully solid draws that have no cutouts. Both paths use the same vertex motion.

On compatible WebGL2 devices, one filtered, seeded 256-pixel noise tile replaces the four sine hashes otherwise needed for each sample of smooth noise. Material selection retains the arithmetic fallback. The route and shadow passes use padded bounds to include swaying vegetation. Small screens use the canvas's native multisampling for the colour pass.

## How a frame is drawn

The [journey art guide](BIOME-ART.md) maps each region to its terrain, obstacles, motion and sound. The Blood WebGL2 colour and depth passes use the same deformation function for plants and wings. The sky, material highlights and projected shadows share a moving light source. The desktop post-processing path blends bright reflections and emissive surfaces using two small render targets. The fixed Time Trial keeps its original lighting.

The course generator, fixed trial route and simulation feed the same positions and camera to every renderer. Inspect `document.querySelector('#world').dataset.pipeline` in a running ride to identify the active renderer.

* **blood-webgl2** runs the render graph in the same Blood WebAssembly instance as the simulation. It consumes visible submissions, compacts repeated geometry into stable instance groups and emits ordered draw commands. Each command selects a shader pipeline, a mesh submission and a range. The shadow pass tests foliage cutouts and off-camera casters in two texel-aligned windows. The colour pass applies material relief, GGX highlights, reflected sky, rain and underwater absorption. It draws transparent effects in depth order. The sky is shaded in screen space behind opaque surfaces.
* The shadow atlas holds 2048 and 1024 pixel squares on desktop, or 1024 and 512 on touch and constrained devices. A device unable to allocate both retains the close 1024 pixel map. On fine-pointer devices with multisampling and at most 3.2 million drawing-buffer pixels, a resolved depth texture supplies contact shading and a local edge filter. Larger buffers and coarse pointers use the direct colour path. The controls and text remain independent of these passes.
* **webgl2** is the original renderer on a WebGL2 context if the Blood WebGL2 path fails. **webgl** uses the WebGL1 implementation. **software** uses the CPU and a 2D canvas when WebGL is unavailable. Restoring a lost context recreates GPU resources from retained data and requests a redraw even while idle.

The graph and command generator live in `engine/draws.blood`. The binding in `src/spatial-gpu.js` marshals the current scene and `src/webgl.js` calls the browser driver. Material, light and sky functions live in `src/spatial-world-shaders.js`, `src/spatial-light.js` and `src/spatial-sky-quality.js`. To edit the generated terrain, work on the spatial generators. To edit packed models, follow BLENDER-PROPS.md.

## Reducing rendering work

`SpatialCourse.uploadScenery` marks the larger, immobile scenery meshes. Between 3,600 and 65,535 input vertices, the renderer bounds consecutive groups of 24 triangles in their original order. Within 110 m, Blood tests each group against the camera, allowing 55 cm for motion on each axis. The shadow pass tests the light volume independently so an off-screen tree can still cast a shadow. For a stationary mesh, at least 384 vertex references must fall outside the view before the renderer compacts the surviving index ranges. A table of cumulative counts maps both ends of a partial draw into the compacted buffer. Blood compares the old and new counts at both ends of each group. When the counts line up again, the renderer can reuse the unchanged tail. WebGL uploads only the span from the first changed index through the last.

Repeated, fully opaque models share vertex and index data. One draw can supply up to 64 instance records with their own transform, inverse transpose, position and tint. The renderer keeps separate lists for close objects, distant ones and casters. Each list tracks which transform records changed since its last draw and uploads the affected span in one call. Fades, partial ranges, surplus instances and transparent surfaces keep their individual draws. The original command list remains available to the fallback renderer.

Every WebGL2 frame starts with one depth clear. Blood projects the same moving sun and wind into two squares in that texture. The 64 m square stays 11.5 to 17.5 m ahead of the ball. The 192 m square moves from 54 to 66 m ahead as the rider accelerates. The ball remains inside the solid core of the close square. Both projections snap to their own world texel grids. The shader blends visibility over 10.56 m at the inner edge and fades the outer projection from 118 to 158 m of camera depth. Sun angle, terrain and coverage limit the actual reach. A shared caster contributes at most one shadow.

Blood tests groups of 24 stationary triangles against each light volume. It sweeps their padded boxes along the light direction through the camera frustum. The distant tile skips fine ground cover and groups whose entire possible shadow is already covered by the close tile. The test includes receiver depth so that a low sun can still project shadows far down the trail. Each tile has separate index ranges and instance buffers. The atlas needs one sampler and both squares refresh before the colour pass.

Casters outside the camera can still shade the trail. Test their bounds along the direction of the incoming light. On a ride, keep at most four recently passed cells for depth only and taper their influence between 48 and 80 metres behind each trailing seam. These cells have no collision or colour draws. The canopy focus advances from 22 to 28 m in front of the camera. The wetland reflection stays 12 m ahead. The fallback keeps the crown and trunk descriptions through the rear fade and releases the meshes immediately. Blood caches the projected ellipse axes per immutable group of crowns. Each change of sun direction, coverage or storage tile rasterizes the canopy from the current transforms into a reusable byte buffer. Discarding a group releases its cached axes.

The Blood WebGL2 shaders receive the two ends of the ambient hemisphere and the direct and atmospheric colour factors once per frame. Per-surface occlusion, highlights, cutouts, wind and all five light samples through mist remain dynamic. WebGL2 can upload the original image sizes and generate their mipmaps directly. The software renderer keeps individual terrain tiles and skips the GPU atlas. WebGL1 and software skip decoding the five 1024² detail scans.

The software rasterizer walks the projected edges before lighting a triangle. It skips a triangle with no visible sample and resumes the colour pass at the first viable row. Both operations use the same pixel centres, edge tolerances and reciprocal depth. A tied depth can still accept a decal. A triangle cut by the near plane goes through clipping first and rechecks the resulting shape. The scratch record is reused for every triangle.

### Adaptive resolution

Blood chooses the initial scene resolution from the viewport, primary pointer and any core or memory hints the browser provides. A phone or a single modest hardware hint starts at up to 1.44 million pixels. Devices with tighter limits start at up to 921,600 pixels. A smaller view keeps its native game resolution. The HUD and menus keep their display resolution. The lighter path uses the smaller shadow atlas and direct colour pass.

These devices can drop resolution after 420 ms of accumulated frame pressure above 37.5 ms. Each late frame counts for at most 60 ms. A steady 30 Hz display recovers this pressure, and seven seconds of frames under 22 ms restores a step toward full resolution. The shadow map and moving light still update every frame.

During rides, the desktop post-processing path can query elapsed GPU time asynchronously with `EXT_disjoint_timer_query_webgl2`. It samples once every six frames when the short side exceeds 600 pixels. A median of five valid samples above 17.15 ms lowers the scene resolution. The floor is 75% per axis or a 540-pixel short side, whichever gives more detail. Three consecutive sample groups below 11.8 ms recover one sixteenth. After a scale change, sampling pauses for 36 frames. No readback or blocking wait is required.

The Blood WebGL2 canvas tracks the display size up to the existing pixel cap. Changing its width or height can block the main thread until the GPU drains its queue. Adaptive steps now change only the internal scene dimensions. Desktop post-processing allocates and validates the scene and bloom framebuffers at display resize. During a ride it changes the viewport and resolves just the active region, avoiding synchronous framebuffer validation on each adjustment. The depth, edge and bloom filters map their samples to this region and reconstruct detail at output size. Freecam uses its own base budget without the desktop timer.

At full resolution the direct path needs no extra work. At lower resolutions it draws into a smaller viewport, copies that rectangle into a reusable RGB texture on the GPU, then filters it across the canvas. Sampling stops at the last live pixel centre. This keeps native antialiasing and avoids reading pixels back to the CPU. The shadow atlas and both light projections stay independent of these changes. The compatibility renderers keep their existing sizing.

Run `node tests/browser.cjs --http --gl --phone --lighting --receivers` after a Sites build. With at least 20 frames in the first biome, this checks for an internal resolution change, a stable canvas, both shadow tiles per draw and distant ground shadows. The reported work times cover the game callback. Delays between ticks include the browser, driver and test harness. Neither measures displayed frame rate.

Run `node tests/renderer-budget.cjs` to check partial ranges, shadow visibility, per-frame depth, GPU timing, instance transforms, buffer disposal and software scanlines. Run `node tests/scenery-appearance.cjs` for scenery transition checks. Both run locally without a player profile.

## Preparing the trail

The trailhead streams the selected route once, then sleeps. When the seed and full initial biome order match, an Endless ride keeps the terrain and landmark meshes and binds them to a fresh progress plan. Between uploads the renderer works through the next stretch of ground in rows and banks. It also prepares a distant terrain and tree pair and a valley section. Each stays hidden until its usual boundary.

On supported WebGL devices, `src/spatial-staging.js` starts one local worker from the inline modules marked `data-ub-stage` in `build.py`. The worker runs the same Blood module and scenery recipes with independent scratch space. It transfers packed CPU buffers for up to two detail cells, one landmark and, near a hollow, one landing area. The renderer controls visibility and GPU uploads. A faster approach gives the worker more lead time while the landing preview still begins at 80 metres. If the worker is unavailable, late or working from an obsolete route, the foreground streamer continues without waiting. Changing routes or disposing a layer invalidates its outstanding work.

Contiguous visible spans use the original vertex or index range directly. Fragmented spans keep their indexed path. Scenery builders reuse scratch meshes after copying out their finished geometry. Run `node tests/staging.cjs` after `python -B build-multi.py --sites` to check the packaged worker and route handoff.

The first program uses the starting biome's material set. A ride that changes biomes prepares the shared shader before the clock starts. Drivers that cannot compile shaders in the background use the shared shader on transitions and defer optional biome variants while riding. The renderer checks each mesh's material codes and the camera's biome blend. Transitions and mixed scenery use the general program. The desktop post-processing path and the touch path write nearby opaque depth first. Both depth and colour passes apply the same leaf cutouts. Touch uses the canvas depth attachment so it can skip hidden pixels without allocating another image.

The Blood WebGL2 path indexes only exact 12-float matches, preserving hard edges, paint boundaries, UV seams and draw ranges. It retains a flat list when indexing would cost more space. Static transforms and unchanged object uniforms can be reused across adjacent draws. The WebGL host assigns shared maps to consistent texture units and changes only the graphics state that differs between adjacent pipelines. A target change resets this cache.

`src/ball-craft.js` validates the local paint description. The preview in `src/interface.js` rasterizes the painted hero mesh on demand in a 2D canvas. Applying a design swaps only the player's mesh. Ball and HUD settings use `underbough.ball.v1` and `underbough.hud.v1`. Neither setting enters the simulation, a time-trial recording or a network payload.

## Surface detail

The client embeds five additional 1K maps. See [the terrain credits](ASSETS.md) for sources. The Blood WebGL2 material shader enables `UB_SURVEY` when the textures and sampler budget are available. The smaller shader keeps the base atlas. Both paths use the same terrain coordinates.

- `routeSkin` continues the surrounding soil, rock and organic cover across the tread. `playaSand` handles sand, clay and salt. Both use positions in the world to vary the width of wear independently of the physical limits of the course.
- `outcrop` projects cliff colour and normal detail across steep faces. Applying a top-down ground map to a vertical surface will stretch its texture.
- `movingWater` turns the water normal with the current. `currentLight` places foam along the banks, reflects the sky and adds underwater lighting and local emission.
- In Alder Marsh and Estuary Tangle, `groveMask` writes root positions to the blue channel and canopy gaps to the alpha channel of the existing 128 × 128 texture. The ground projection covers a 40 m square. Its origin advances in exact 16-texel steps. `floodCover` samples that projection for contact ripples and approximate reflections. The red and green channels keep their sun projection.
- Sample distant props using the same `uValleyColumns` and triangle diagonals as the rendered valley. Integrate wind drifts into `uDesertNearHeight` to avoid intersecting sheets of sand.
- The shadow comparison accounts for the receiving surface slope. Keep the light direction in sync with the sky and the camera-independent depth pass. Check both grazing light on rock and the contact shadow under the ball.

## Rendering source map

| Source | Responsibility |
| --- | --- |
| `engine/terrain.blood` | Route profiles, relief and batched tread and bank samples for each row |
| `engine/corridor.blood` | Speed-dependent terrain and lighting distances, limited by ready ground |
| `engine/canopy.blood` | Canopy, trunk and marsh lighting masks |
| `engine/rain.blood` | Rain motion, impact clipping and triangle queries shared with Freecam |
| `engine/ceramic.blood` | Sphere tessellation, paint bands, earned enamel and firing |
| `engine/optics.blood` | View basis, both sun grids, swept caster bounds, clip planes and model transforms |
| `engine/surfaces.blood` | Vertex welding, combined material classification and stream packing, sphere shadow |
| `engine/cover.blood` | Bank projection and conservative occlusion |
| `engine/packets.blood` | Mesh bounds, visible packet ranges, changed index spans and scene resolution |
| `engine/radiance.blood` | Light mixing and procedural relief texture |
| `engine/draws.blood` | Stable instance grouping, prepass selection, transparent ordering and frame graph |

A render frame starts with a 69-number camera block. Slots 54 through 68 carry the distant light centre, frame, two snap offsets and tile size. A zero tile size keeps the close map active on its own. The host gives each geometry submission a frame-local index. Blood writes four numbers per draw in execution order. Those numbers select an input submission, render pipeline, first vertex or index, and count. The binding submits the specified ranges using shared vertex arrays. Draw calls never retain a live pointer to a previously grown Wasm heap.

Browser-only work includes image decoding, GPU allocation, WebGL calls, asset placement scripts, UI, audio and network I/O. The WebGL1 and Canvas compatibility renderers remain available and use the Blood camera, terrain, ball and simulation. The packed client has no external rendering library.

## Build and verification

Run `python -B build-multi.py` for a standalone page. Run `python -B build-multi.py --compile` after changing the engine. See README.md for the pinned compiler. The client loads the engine directly from the page.

Run `blood test -k kernel` from `engine/` for the focused math checks. From the project root, run `node tests/canopy.cjs` and `node tests/rain.cjs` for lighting masks and rain contact. Use `node tests/renderer-budget.cjs` to check clipping, shadow pass order, scale policy, batching and buffer lifetimes. With Chrome and Playwright installed, `node tests/browser.cjs --gl --pixels` checks the standalone WebGL2 path. Set CHROME to the local executable if needed. After a Sites build, run `node tests/browser.cjs --http --gl --lighting` for a short accelerated descent that checks both shadow tiles in every frame. Use 20 frames or more. Add `--phone --receivers` to sample the live depth atlas on actual ground triangles beyond 80 m after the timed frames. Add `--compare <original-client>` for a seeded comparison against the original published pre-migration page. Pixel readback stalls the GPU, so skip `--pixels` for timing measurements. The harness keeps samples in memory.
