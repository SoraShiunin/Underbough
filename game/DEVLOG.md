# Development history

## v28 — One-thumb mobile driving

- The touch joystick now has two analog axes. Drag left/right to steer, up to accelerate, down to brake, or diagonally to combine them. The separate speed buttons are removed.
- The stick recenters on release, cancellation, capture loss or pause. Desktop keyboard controls, steering physics and saved runs are unchanged.

## v27 — Eleven distinct landscape passes

- Redwood and every unlockable biome now have independently authored, seed-driven scenery: unique geology, vegetation and landmarks, not a shared color preset. Additions participate in the existing near, proxy and valley streams without adding a separate object/draw handle per landmark.
- The existing per-cell geometry ceilings still apply. New groups are admitted whole rather than clipped into floating pieces. Redwood’s established dense woodland gets only a 260-triangle near-art allowance. Biome progress, timed routes, weather and all gameplay paths remain unchanged.

## v26 — Ecology realism pass

- Rebuilt all ten added biomes: natural branching foliage and layered distance silhouettes, irregular geology, seeded ground cover and substrate, seasonal debris, reshaped valley lighting and streambeds. Four packed original albedo tiles use the existing fragment texture budget. Drier environments show gravel bars and washes instead of the former continuous ditch.
- Kept the v25 biome ladder, route simulation, race seeds and weather schedule. Added an actual WASM-driven unlock check within 0.1 m of a hollow entry and coverage for deterministic materials, placements and streambed joins in all ten regions.

## 2026-12-11 — Eleven biomes in Endless

- Redwood Trails is joined by Fern Basin, Birch Run, Granite Shelf, Maple Vale, Alder Marsh, Ochre Gorge, Snowline, Bamboo Hollow, Heather Coast and Silvercanopy. Biomes change seeded trail curvature, hills, channel widths, plants, landmarks, sky tones and environmental sound. Each shape is rendered at matched road seams, and the next region's distant meshes are warmed before the switch.
- Ride 1,000 metres in the newest biome to discover the next. Biomes settings can turn automatic switches off, pin a biome or disable individual unlocked regions. The biome save is separate from unchanged Time Trial gameplay and records.

## 2026-12-11 — The trail after the rain

- Quiet showers now leave water in shallow, seeded depressions. Rims feather into damp heartwood, water picks up the sky and canopy colors, and small drops send local ripples across the surface. Damp timber and stone dry at different rates from standing water.
- The ball raises brief spray on real crossings. Dry landings, leaf drifts and hollow impacts have restrained local particles. Effects are reused and disposed with the streamed course; reduced motion leaves their static surfaces in place.
- Time Trials remain dry and keep all existing physics and records. A matched saved v23 trail finished in the same 30.37 seconds with the same three leaf drifts; no extra assets or render targets.

## 2026-12-11 — Dusk, dawn and a clearer trailhead

- Endless descents now change from daylight through dusk and moonlight to dawn over a 258-second continuous cycle. The sun sets and rises at opposite shoulders, moonlight reveals the canopy and distant ridges, and quiet rain has a minimum 156-second dry interval. Weather follows the original run clock through pause and hollow transitions; Time Trials always have dry daylight.
- A two-card trailhead explains each mode, a high-contrast HUD keeps pace and hollow guidance readable at night, and phone layouts keep the joystick, speed, and pause controls within easy reach. System and in-game reduced motion limit the decorative effects.
- The standalone build preserves physics, old seed editions and saved split comparisons. There are no new media dependencies or rendering passes.

## 2026-12-11 — Clearer hollow entry

- Ease the chase camera toward the real opening during the first half-second, keeping the near lip from hiding the ball and inner timber at an oblique angle. The correction fades before the landing view and does not move the ball or change steering.

## 2026-12-11 — Hollow entrances and descent

- Reworked the solid trail surface at hollows into irregular, bevelled openings with exposed timber, silt, small stones, and torn roots. Trail and shaft now share the same upper edge; the swept entry footprint is unchanged.
- Shaped the shaft with ribs, knots and changing light. Visible chips come from actual wall contacts. A landing shadow comes into focus over the real catch ramp, while the chase view eases into the lower trail without taking steering away. The lower forest returns to normal daylight.
- Course seeds, hole rarity, run records, gravity, steering input and landing momentum are unchanged. The upper course is still released after the lower trail takes over.

## 2026-12-11 — Gradual scenery and quieter, steadier rain

- Fresh near scenery and distant trees fade in from their completed meshes. The solid course, hazards, and ridge surfaces stay visible throughout; coarse trees remain while higher detail eases in. This is a timed per-object transition, not fog.
- Showers now last 37–42 seconds with smooth ramps, followed by at least 126 seconds of dry play. The elapsed gameplay clock pauses with the game and survives a hollow drop. Rain and rain-only drips use 48% of their former gain; cave drips and music keep their level. Saved routes and physics remain unchanged.

## 2026-12-11 — Rare hollows and woodland daylight

- New Route Edition 3 gives fresh Time Trials one or two optional side hollows. In a 512-seed sample the upper-route average fell from 4.85 to 1.76. Endless gaps were about 519–922 metres and the minimum observed gap to the next hollow after landing was 570 metres. Saved Edition 1 and 2 routes retain their original contacts and pace data.
- Rebuilt the distant valley with softly contoured wooded slopes and irregular tree groups. Added a layered moving cloud field and an appropriately sized sun in a separate sky pass, not a fog or distance fade. Clear and rainy daylight remain; there is no night mode.

## 2026-12-11 — Fog-free streaming and full-flow playtest

- Replaced the fades that hid the draw boundary with a real, cheaper distant trail and woodland, framed by wider valley terrain. Nearby detail still streams and unloads behind the player. The hollow camera stays inside the shaft without changing collision or gravity.
- Varied the first obstacles and hollow placement on lower trails. Old saved trials retain their original route and splits. Fixed dropped keyboard inputs during loading, paused interrupted starts, and stopped requesting frames continuously on idle menus, pause, and results.
- The playtest covered launching and finishing Time Trial, bypassing and taking hollows, replaying a saved trail, starting endless mode, focus loss and resume, menus and music. Phone layouts were checked in Chrome; physical devices and discrete-GPU frame rates were not measured.

## 2026-12-11 — Hollow landmarks and Time Trial replay

- Built torn redwood snags and bracket fungi as landmarks, opened up maple silhouettes, refined wood grain, and blended the hollow lip into the actual tread instead of layering a floating ring. The scene uses raster lighting and does not change movement or collision.
- Added a small approach guide for choosing whether to descend, and made the saved Time Trial route replayable from the menu. On the same seed, pace notes compare times at 100-metre intervals; old best times remain replayable without splits. Endless mode does not save race records.

## 2026-12-02 — First playable forest descent

- Developed chase-camera concepts for an ivory ball with a vermilion stripe rolling through giant redwoods. Explored leaf drifts, branch hops, rain and hollows that drop the ball through the forest floor.
- Implemented the movement and contact simulation in Rust and compiled it for WebAssembly. Defined a timed route to the creek with optional hollow shortcuts and immediate retry.
- Built original procedural forest artwork and a Web Audio soundscape with birds, rolling wood, rain, wind, dry leaves and landing sounds. Added the HUD, keyboard and touch controls, pause and mute.
- Created a self-contained HTML build and a reproducible source-to-HTML packaging script.

### Browser verification

- Tested the running game in a cloud browser at 900 × 600 and 1920 × 1080 DOM viewport sizes. Both samples had a median frame rate of 30 fps. The 95th-percentile frame times were 33.4 ms at 900 × 600 and 50.0 ms at 1920 × 1080.
- At the 1920 × 1080 viewport, adaptive rendering used a 979 × 551 internal canvas during the sample.
- Finished a manual run in 29.52 seconds with three hollow shortcuts and verified that retry started a new descent.

## 2026-12-02 — Forest fidelity and sound

- Integrated a photographed redwood backdrop, modeled trees with photographic bark and foliage, detailed terrain, and a leaf atlas shared by dry drifts and airborne leaves. Built a hollow interior with a bark-lined drop and a lit exit to the forest. The offline HTML embeds the finished artwork and decodes each image once.
- Refined drift and impact sounds. Dry leaf blades brush together and stems snap. Rain changes the crunch to a softer swish. The rolling layer fades at takeoff, wind builds during the hollow drop, and wood contact returns on landing.
- Compared fixed-seed Canvas2D frames rendered independently with Skia. The replay exercised the game's normal keyboard input, contact detection and compiled WebAssembly while the camera advanced every frame. Captured the sunny track, branch takeoff and flight, hollow lip, mid-fall, landing and rain. At 1280 × 720, each sampled frame retained 18 scenery cells.
- Verified the compiled WebAssembly independently in Node. Steering reached both sides, braking preserved forward motion, the branch reached its landing, and the hollow lasted approximately 2.1 seconds. Contact counts, the 1,100 m finish signal and retry reset all passed.
- Checked image embedding and offline packaging. Each embedded WebP matched its source bytes and decoded successfully. Asset provenance and source-generator details are in ASSETS.md.

### Final browser and renderer checks

- Cached the course's terrain rows within the streamed window and discarded rows as they passed behind the camera. The forest renderer reuses pre-cropped tree, fern and rock sprites at a small set of resolutions, with their shadows and wet variants prepared for reuse.
- At a 900 × 600 viewport, the final browser run rendered to a 900 × 600 canvas. Its 273-frame sample had a median rate of 30 fps and a 95th-percentile frame time of 50.0 ms.
- At a 1920 × 1080 viewport, the renderer adapted to a 1094 × 616 canvas. Its 249-frame sample had a median rate of 30 fps and a 95th-percentile frame time of 50.0 ms.
- Both browser test runs reached the first hollow and the rain. The resumed 1080p run finished in 46.92 seconds with two hollows and three leaf drifts. Selecting Ride again reset the HUD to 0%.

## 2026-12-02 — Chase-camera and forest pass

- Adjusted the trailing camera to bring the ball closer while preserving lateral movement and a view of the landing. The sphere occupied 27.2% of the sunny frame height, 25.9% in rain, 26.7% at the branch and 20.7% inside the hollow. Visual estimates from the reference images were 27–29% outdoors and 22–24% in the square hollow panel.
- Grouped redwoods into mature groves, added a perched bird by the first leaf drift, and refined wet canopy light and the ball’s puddle reflection. The visible diagonal branch and its swept collision follow the same centerline. The hollow has a wider upper opening and cooler light at its exit.
- Tested the exact standalone in Chrome. At 900 × 600, the game was ready in 673 ms. Its native 900 × 600 canvas produced a median 60 fps and a 95th-percentile frame time of 33.4 ms over 306 sampled frames. At 1920 × 1080, the game was ready in 313 ms. Its 1094 × 616 canvas produced a median 30 fps and a 95th-percentile frame time of 50.1 ms over 246 sampled frames. Both runs reached a hollow and the rain.
- Rendered 11.85 seconds of the soundscape with native Web Audio at 48 kHz. The peak was −4.8 dBFS. Across a 2.1-second drop, the late hollow wind measured 12.4 dB higher in RMS level than the early wind.
- Exercised the production scenery and material caches over six seeds, each with a full 1,100 m traversal and a retry. The audit covered all 92 route cells in each of 12 traversals and used a Skia-backed material cache. Of 6,612 sampled draw calls, all 6,612 cleared their projection cache. The largest retained window comprised 18 scenery cells, 308 scenery entries and 58 terrain rows. The largest single-frame projection cache held 432 coordinates.
- Normal contact bursts peaked at 35 particles. Repeated forced bursts stopped at 64, and both expiry and reset cleared all particles. All 88 sprite resolutions and weather variants together occupied 19,927,032 raw RGBA bytes, about 19.0 MiB. Repeated requests for every variant reused the same entries.

## 2026-12-02 — Creek, leaf banks and rain

- Reworked the creek banks, the moss-covered outer edge of the trunk and the lower redwood boughs. Expanded the leaf atlas with a continuous irregular bank of overlapping leaves. Steering along that bank produces spaced rustles. Puddle contacts throw a short sheet of water to either side of the ball, followed by separate droplets.
- Reviewed the final visual sequence against six selected reference moments. The offline HTML was 2,713,810 bytes.
- In Chrome at 900 × 600, the game was ready in 846 ms and used the full 900 × 600 canvas. A 291-frame sample had a median rate of 30 fps and a 95th-percentile frame time of 33.4 ms. At 1920 × 1080 it was ready in 544 ms and adapted to a 1094 × 616 canvas. A 259-frame sample had a median rate of 30 fps and a 95th-percentile frame time of 50.0 ms. Both runs reached a hollow and the rain.
- The accelerated 1080p run reached the creek in 26.96 seconds, taking three hollows and crossing three leaf drifts. Ride again reset the HUD to 0% and 0:00.
- Replayed the final HTML's input handlers and compiled movement simulation independently. Keyboard and simultaneous touch controls steered and changed speed. Pointer release and cancellation cleared held controls, braking kept the ball moving at 8 m/s, and pause, resume, focus loss and retry passed. The run triggered leaf rustles, branch lift, landing, a roughly 2.1-second hollow and rain puddles.
- Repeated the full-route cache audit on the final HTML over six seeds, each with a fresh run and a retry. All 6,612 sampled frames reset the projection cache. The maxima were 18 streamed cells, 58 terrain rows, 446 per-frame projection coordinates and 308 scenery entries. Regular contact bursts peaked at 35 particles and forced bursts at 64. The complete 88-entry sprite cache held 19,927,032 raw RGBA bytes. Offscreen rows and cells were evicted and retry cleared all particles.

## 2026-12-02 — Three-dimensional redwood descent

- Rebuilt the course and chase camera in world coordinates. The ball, track, redwood groves, roots, ferns, creek, bird, leaf banks and rain now have modeled depth. The trunk mesh has openings above the hollow shaft, with a lower ramp beneath the exit.
- Built the branch around the same crooked centerline used for collision. Fitted folded leaves and pools of water to the curved tread. The striped ceramic sphere rotates as it rolls, and airborne contact effects have their own meshes.
- Switched the scene to a WebGL renderer with a software rasterizer. The world streams in 16-metre sections. Passing a section releases its mesh, and retry clears the previous run's scenery and particles.
- Embedded the surface textures used by the spatial renderer in the playable HTML. The complete route, geometry generators, shaders, controls, sound synthesis and WebAssembly simulation load from the same file.
- Added foliage and leaf surface detail, light shafts between the redwoods and a camera-dependent reflection of the ball in puddles. Reduced detail in distant scenery.

## Multi modes

- The live site adds Multi → Vs. Bots and Online Rooms, each with a seeded 1,100 m Time Trial and Endless by distance.
- Offline rivals use isolated copies of the game simulation. Online rooms use a shared seed and server clock, a six-person guest roster, collision-free visible rivals on the same trail, and unranked progress. Smaller local terrain windows never wait for remote players. Private rooms are unlisted and use a code.
- Multi does not overwrite the solo time-trial record or credit solo biome unlocks. The separate v28 OpenGame archive is unchanged and has no room UI or network dependency.

Daily Boards use the Lisbon date and a shared daily course in public rooms. There is one best result per anonymous daily guest alias, with private rooms excluded and public posting optional. Bot results stay on the current browser and are separated by difficulty and race mode. No account or real-money system.
