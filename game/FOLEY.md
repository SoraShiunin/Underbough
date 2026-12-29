# Field recordings

The hosted game uses 52 short edits from 28 recordings on Freesound. Each source page listed **Creative Commons Zero 1.0** when reviewed on 16 December 2026. [CC0](https://creativecommons.org/publicdomain/zero/1.0/) allows copying, commercial use, editing and redistribution. Credits are included to make the sources easy to review. These recordings are nonexclusive.

The public build uses procedural audio by default. The recordings below are credited for reference. To include a local recording you have rights to use, save a mono, 16-bit PCM WAV at 24 kHz with the corresponding filename under `game/assets/foley/`. Use 20 ms to 2 seconds of audio. The builder embeds local files into the game and Git ignores them.

## Where to make changes

- **One object** — In [Workshop](WORKSHOP.md), choose **Scenes → Objects**. Select the biome and contact, then switch takes, tune a material or import a replacement for just that object.
- **A material** — Under **Project → Impact sounds**, choose a biome. Each contact has a main recording pair and a detail pair. The two takes alternate on repeated hits. Speed and pitch variation apply during play.
- **A shared recording** — Choose **Project → Field recordings**, listen to an edit, then replace it. The change follows that file into every material using it. Update this register if you replace a recording. Preview a draft before saving.

## Source and build

The following filenames describe the optional WAV inputs. The table gives the selected windows in seconds in each high-quality MP3 preview, before trimming leading silence, filtering, fades and level adjustments. The rolling ball uses a crossfaded loop. The [source register](assets/foley/sources.json) records the source links, processing settings, and SHA-256 digests of the downloads and edited WAVs.

Run `python -B build-multi.py` from this checkout. The builder reads the WAVs in a fixed order, validates duration and format, and packs logarithmic 8-bit samples into the client. No remote audio requests are needed. [habitat-audio.js](src/habitat-audio.js) decodes individual recordings on demand and mixes short layers into a single buffer per hit. [sound.js](src/sound.js) controls rolling, water, music and playback.

| Recording | Creator | Edit and source window in seconds |
| --- | --- | --- |
| [Wood Impact](https://freesound.org/people/michorvath/sounds/269717/) | michorvath | `log.wav` 0.322–1.002 |
| [wood plank impact ground hits forest bouncing](https://freesound.org/people/unfa/sounds/857862/) | unfa | `oak.wav` 0.738–1.132 · `plank.wav` 3.842–4.210 |
| [Branch Crack](https://freesound.org/people/lukabea/sounds/660471/) | lukabea | `crack.wav` 0.733–1.225 · `split.wav` 3.281–3.775 |
| [BreakingTwigs.wav](https://freesound.org/people/derjuli/sounds/824111/) | derjuli | `twig.wav` 3.409–3.645 |
| [Bamboo hit](https://freesound.org/people/michorvath/sounds/386888/) | michorvath | `cane.wav` 0.094–0.493 |
| [Bamboo Knock.wav](https://freesound.org/people/Romeo_Kaleikau/sounds/588244/) | Romeo_Kaleikau | `joint.wav` 0.000–0.167 |
| [Ball Bouncing on a wooden floor OG.wav](https://freesound.org/people/Hashdemboii/sounds/493236/) | Hashdemboii | `thump.wav` 7.323–7.770 · `bounce.wav` 14.842–15.331 |
| [Generic Soft Wood/Floor Hits](https://freesound.org/people/SirBagel/sounds/732813/) | SirBagel | `tap.wav` 1.793–2.060 · `timber.wav` 0.949–1.278 |
| [Foley_Rocks_Stones_Impacts_Mono.wav](https://freesound.org/people/Nox_Sound/sounds/567701/) | Nox_Sound | `stone.wav` 1.526–1.945 · `slab.wav` 16.548–17.095 |
| [S_O_1_Rocks_Falling_06.wav](https://freesound.org/people/Tim_Verberne/sounds/576107/) | Tim_Verberne | `chips.wav` 0.199–0.735 · `rattle.wav` 0.841–1.423 |
| [Pottery in Gravel.wav](https://freesound.org/people/200221-WeanBekker/sounds/543716/) | 200221-WeanBekker | `shard.wav` 9.945–10.294 · `pottery.wav` 15.278–15.719 |
| [Footsteps On Gravel](https://freesound.org/people/IENBA/sounds/818562/) | IENBA | `gravel.wav` 0.004–0.336 · `skid.wav` 5.005–5.370 |
| [Footsteps Dirt Gravel](https://freesound.org/people/PotatokingXII/sounds/352870/) | PotatokingXII | `grit.wav` 5.617–6.002 · `dirt.wav` 8.752–9.181 |
| [Steps on sand](https://freesound.org/people/Primitv094/sounds/784913/) | Primitv094 | `sand.wav` 1.572–1.903 · `drift.wav` 4.742–5.071 |
| [Ice Break Crunch Crack Foott 02](https://freesound.org/people/JackMenhorn/sounds/213579/) | JackMenhorn | `ice.wav` 26.966–27.652 · `fissure.wav` 20.665–21.219 · `crust.wav` 44.887–45.237 |
| [walking through crunching snow](https://freesound.org/people/cbrews/sounds/790539/) | cbrews | `snow.wav` 5.411–5.805 · `powder.wav` 7.694–8.180 |
| [Snowboard_Slide_Loop_Mono_01.wav](https://freesound.org/people/Nox_Sound/sounds/612665/) | Nox_Sound | `slide.wav` 0.933–1.595 · `rush.wav` 8.248–9.012 |
| [Dry Leaf Rustling](https://freesound.org/people/ChristopherJngs/sounds/829372/) | ChristopherJngs | `duff.wav` 16.978–17.492 · `foliage.wav` 37.481–38.008 |
| [Rustling foilage 2.wav](https://freesound.org/people/GUS_MAN/sounds/190640/) | GUS_MAN | `bracken.wav` 1.353–1.775 |
| [Rustling grass](https://freesound.org/people/Wigglesworth/sounds/767220/) | Wigglesworth | `frond.wav` 3.538–4.090 |
| [Slime](https://freesound.org/people/qubodup/sounds/127449/) | qubodup | `resin.wav` 44.553–45.034 · `peel.wav` 48.288–48.638 |
| [Footsteps-Mud&Grass](https://freesound.org/people/jonccox/sounds/231317/) | jonccox | `mud.wav` 0.945–1.341 · `peat.wav` 4.492–4.948 |
| [Splashing Footsteps Shallow Water](https://freesound.org/people/ChristopherJngs/sounds/861369/) | ChristopherJngs | `splash.wav` 3.513–3.980 · `wake.wav` 0.876–1.402 |
| [running through a puddle](https://freesound.org/people/launemax/sounds/249930/) | launemax | `spray.wav` 1.686–2.165 · `droplets.wav` 2.329–2.815 |
| [Underwater recording of aquatic movement, bubbles and drops.](https://freesound.org/people/felix.blume/sounds/384218/) | felix.blume | `reef.wav` 18.160–18.908 · `surge.wav` 94.986–95.788 · `foam.wav` 73.118–73.985 · `swell.wav` 25.064–25.923 · `stream.wav` 62.007–62.648 · `depth.wav` 106.630–107.112 |
| [Whoosh - Big stick - OS ST 1](https://freesound.org/people/Sadiquecat/sounds/855704/) | Sadiquecat | `air.wav` 0.048–0.528 |
| [Stick - Whoosh 9 (Airy)](https://freesound.org/people/Sadiquecat/sounds/802467/) | Sadiquecat | `breeze.wav` 0.045–0.530 |
| [Rubber ball rolling on floor](https://freesound.org/people/89o_dev/sounds/869171/) | 89o_dev | `roll.wav` 2.492–4.413 |
