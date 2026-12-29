# Underbough asset credits

The repository's MIT license covers the code and documentation. Artwork, textures, fonts and other media have their own terms. Preserve the licenses and notices below when reusing third-party assets. For original game art without an explicit reuse license, obtain permission or supply your own replacements before redistributing it.

## Interface

The Android journal uses a glyph atlas generated from the Latin variable fonts [Fraunces](https://github.com/google/fonts/tree/main/ofl/fraunces) and [Hanken Grotesk](https://github.com/google/fonts/tree/main/ofl/hankengrotesk). Both use the SIL Open Font License 1.1. Retain the [Fraunces notice](assets/type/Fraunces-OFL.txt) and [Hanken Grotesk notice](assets/type/HankenGrotesk-OFL.txt). The Windows version draws using installed system fonts.

The [title lettering](assets/menu/underbough.webp) and [painted selection stroke](assets/menu/stroke.webp) are original ImageGen assets. The numbered journal cards in [assets/menu](assets/menu) were captured using the earlier game camera. They document the landscape themes. Current scenery is drawn in real time.

## Landscape art

The transparent foliage sheets `spray-meadows.webp`, `spray-canopy.webp`, `spray-shore.webp`, `spray-fringe.webp` and the distant terrain silhouettes in `horizons.webp` were made with ImageGen for Underbough. The native renderer uses the distant landscape strips with procedural geometry, fog and light. The original source sheets are kept for reference.

## Reference materials

These [Poly Haven CC0 materials](https://polyhaven.com/license) are included for artists in the source tree. They do not need to be installed alongside the game.

- [Cliff Side](https://polyhaven.com/a/cliff_side) by James Ray Cock, Dario Barresi and Jenelle van Heerden. Diffuse and OpenGL normal for mineral faces.
- [Dry Ground Rocks](https://polyhaven.com/a/dry_ground_rocks) by Rob Tuytel. Pebbles, regolith and dried earth.
- [Mud Forest](https://polyhaven.com/a/mud_forest) by eye-candy.xyz. Fallen foliage and humus.
- [Brown Mud Leaves 01](https://polyhaven.com/a/brown_mud_leaves_01) by Rob Tuytel. Plants and damp margins.

The native surface generators combine the following two packed sheets with procedural pigments and relief. Other textures below are included as source artwork.

## Surface textures

- **Redwood bark.** `assets/forest-bark-source.webp` is a rectified bark crop from *Grove of redwood trees in Redwood National and State Parks, June 24, 2024*. Shawn Miller photographed the grove for the Library of Congress. The source photograph is released under CC0 1.0. Native tree bark is generated in [Blood](engine/bark.blood). [Photograph and license](https://commons.wikimedia.org/wiki/File:Grove_of_redwood_trees_in_Redwood_National_and_State_Parks,_June_24,_2024.jpg)
- **Weathered heartwood.** `assets/weathered-heartwood.webp` uses original weathering, damp pockets and muted cedar pigments with fine relief from *Bark Brown 02* by Rob Tuytel, released through Poly Haven under CC0. [Bark Brown 02](https://polyhaven.com/a/bark_brown_02) · [Poly Haven license](https://polyhaven.com/license)
- **Forest floor.** `assets/forest-floor.webp` is derived from the diffuse map of *Forest Leaves 04* by Rob Tuytel, released through Poly Haven under CC0. It supplies surface detail on the modeled forest floor. [Forest Leaves 04](https://polyhaven.com/a/forest_leaves_04) · [Poly Haven license](https://polyhaven.com/license)

- **Foliage.** `assets/spatial-foliage.webp` is prepared for the three-dimensional tree and fern meshes from original foliage artwork, a leaf crop from Shawn Miller’s CC0 redwood grove photograph, and the project’s forest atlas. [Photograph and license](https://commons.wikimedia.org/wiki/File:Grove_of_redwood_trees_in_Redwood_National_and_State_Parks,_June_24,_2024.jpg)

- **Trail leaves.** `assets/spatial-leaves.webp` is an original atlas of maple and alder blades. The generator adds torn edges, veins and dry pigments and incorporates a maple motif from the project’s earlier leaf atlas.

- **Biome substrates.** `assets/biome-surfaces.webp` is original OpenAI image-generated albedo artwork (moss, granular snow, weathered sandstone and mineral trail). The tiles are sampled in [materials.blood](engine/materials.blood). The assets contain no reference photographs and have no runtime dependencies. The visual pass consulted the US National Park Service's [Fern Canyon](https://www.nps.gov/places/ferncanyon.htm), [snowy subalpine firs](https://npgallery.nps.gov/AssetDetail/ec3b9dc2-e68d-cc8f-c3c0-b1c1755bb2aa), and [Capitol Reef sandstone landscape](https://npgallery.nps.gov/AssetDetail/8e6bf5e7-09ac-4ace-8f6b-c8eacf14ce2f) as visual reference only.

## Game geometry, motion and sound

Blood code builds the forest from original procedural meshes. These include the redwood crowns, trunks and roots, ferns, rocks, creek and banks, hollow shaft, landing ramp, branch obstacles, folded leaves, bird, ceramic ball and weather effects. The route and chase camera were developed for Underbough. AI-generated concept studies guided the ball, forest and hollow designs.

## Soundtrack and sound effects

The public repository includes the mixer, file names and credits. It omits the recordings. The private distribution includes music and recorded effects. See [field recordings](FOLEY.md) for all 52 short WAVs and their source credits.

The optional audio pack includes the nine soundtrack and gameplay cues below. Each source is published under [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/), allowing free commercial use, modification and redistribution without an attribution requirement. Credit is included voluntarily. The assets are not exclusive to Underbough.

| Game file | Original and creator | Adaptation |
|---|---|---|
| `audio/music.mp3` | [Forget Me Not](https://opengameart.org/content/forget-me-not), Kistol | Seamless piano loop, leveled and encoded for the game |
| `audio/menu-music.mp3` | [Heavenly Loop](https://opengameart.org/content/heavenly-loop), isaiah658 | Leveled and compressed for the main menu |
| `audio/race-ambient.mp3` | [Ambient Relaxing Loop](https://opengameart.org/content/ambient-relaxing-loop), isaiah658 | Soft synth pads, leveled and encoded for the game |
| `audio/race-first-light.mp3` | [First Light Particles](https://opengameart.org/node/182244), Yoiyami | Gentle piano, leveled and encoded for the game |
| `audio/start.mp3` | [Menu Select](https://opengameart.org/content/menu-select), Musheran | Level and format adjusted for the run start |
| `audio/branch.mp3` | [Saw or Wood Impact](https://opengameart.org/content/saw-or-wood-impact), StarNinjas | Single dry wood hit extracted from the original recording |
| `audio/hollow.mp3` | [Air Woosh Move](https://opengameart.org/content/air-woosh-move), Almitory | Level adjusted and tail softened for entering a hollow |
| `audio/land.mp3` | [Jump Landing Sound](https://opengameart.org/content/jump-landing-sound), MentalSanityOff (OpenGameArt upload by qubodup) | Level and low-end adjusted for landings |
| `audio/finish.mp3` | [Correct Bell](https://opengameart.org/content/correct-bell), Fupi | Level and format adjusted for the finish |

### Ride music

Create the `assets/audio` directory and add MP3s you have permission to use. The mixer plays `menu-music.mp3` on the menu. It rotates between available ride tracks, including `music.mp3`, `race-ambient.mp3` and `race-first-light.mp3`. Rebuild the APK to embed audio. The mixer crossfades on the audio clock and follows pause and mute.

The optional names for the other three tracks are `sun-through-ferns.mp3`, `the-glass-current.mp3` and `the-amber-mile.mp3`. Missing tracks are skipped.

### Field-recorded birds

The optional sound pack plays eight brief bird recordings at irregular intervals. The source recordings allow commercial use and adaptation. Credit is provided here. Cuts are high-passed, leveled, edge-faded and encoded in mono MP3. The game makes no streaming requests for these samples.

| Game files (in listed order) | Recording and original creator | Licence and excerpt ranges (seconds) |
|---|---|---|
| `bird-backyard-pips.mp3`, `bird-backyard-trill.mp3` | [Bird chirping sounds](https://lpc.opengameart.org/content/bird-chirping-sounds), syncopika | CC0 1.0; 0.63–1.30 and 1.45–2.79 |
| `bird-woodland-whistle.mp3`, `bird-woodland-twitter.mp3`, `bird-woodland-answer.mp3`, `bird-woodland-single.mp3` | [Ambient Bird Sounds](https://opengameart.org/content/ambient-bird-sounds), isaiah658 | CC0 1.0; 1.37–2.90, 6.62–8.08, 14.75–16.22 and 21.46–22.21 |
| `bird-fontainebleau-wren.mp3`, `bird-fontainebleau-chatter.mp3` | [Birds forest.ogg](https://commons.wikimedia.org/wiki/File:Birds_forest.ogg), Barracuda1983 | Author's worldwide public-domain release with unconditional-use fallback; 9.18–10.32 and 11.58–13.84 |

## Redwood Hollow

**Twisted Root Sculpture** and **White Trillium Cluster** were generated in Meshy 6 Lite by Safirey. The source meshes are licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The root used an original reference image generated via fal. Earlier versions adapted these references. All native models use runtime geometry and locally authored materials.

The optional redwood bark and wet slate sheets generated with Nano Banana 3 via fal and the root creak from ElevenLabs are excluded from the public tree and native runtime.
