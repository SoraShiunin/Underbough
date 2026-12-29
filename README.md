# Underbough

[Play in your browser](https://underbough.safirey.com/) · [Controls](game/README.md#play) · [Android build](android/README.md) · [Workshop](game/WORKSHOP.md)

Guide a marble down a giant redwood, dive through a hollow and roll across a frozen lake. Underbough generates the trail as you ride through 17 biomes. Chase a ghost in a seeded time trial or use Freecam to explore any biome from the start.

## Run offline

Clone or download the repository. From its root, with Python 3.12 installed, run

```sh
python -B game/build-multi.py
```

Open `game/dist/client/index.html` locally in a modern browser. This file includes the engine, graphics and sound. No account or running server is required for solo play. Steer with **A/D** or the arrow keys, or drag anywhere on a touchscreen. Hold **W** to accelerate and **S** to brake.

For multiplayer and leaderboards, [host the included room service](game/README.md#hosting) with your own database. The [offline Android project](android/README.md) builds a separate app with its own save space and signing key.

## Where to start

| Change | Source |
| --- | --- |
| Movement, collisions, camera, procedural terrain and rendering decisions | [Blood engine](game/engine/) |
| Frame pacing, adaptive resolution and canopy projection | [Lens](game/engine/lens.blood), [canopy](game/engine/canopy.blood), [rendering guide](game/RENDERING.md) |
| Scenery, WebGL2, controls and audio | [Browser integration](game/src/) |
| Biome art, obstacles and local editing tools | [Biome guide](game/BIOME-ART.md), [Workshop](game/WORKSHOP.md) |
| Race rooms and storage | [Worker](game/worker/), [migrations](game/drizzle/) |

The included WebAssembly module is built from the Blood sources. After editing a `.blood` file, follow the [compiler instructions](game/README.md#rebuild) and run `python -B game/build-multi.py --compile`. The build checks that the module matches its source.

## License and media

The game code, tools and Android wrapper are available under the [MIT License](LICENSE). Commercial forks are welcome. Keep the copyright and permission notice with copies or substantial portions of the software.

Artwork, model data, textures, fonts and recordings have separate terms. Check the [asset credits](game/ASSETS.md), [field recordings](game/FOLEY.md) and [Redwood Hollow credits](game/REDWOOD-PASSAGE.md) before redistributing them. The MIT grant covers code and documentation only.

The public build uses procedural sound and the built-in wood and stone materials. It ships without music or recorded samples. The hosted game also uses two extra Redwood Hollow textures. All 17 biomes run offline without these extras.

To use your own music, add `game/assets/audio/menu-music.mp3` for the title and `game/assets/audio/music.mp3` for rides, then rebuild. See the [audio slots](game/ASSETS.md#ride-music) for the rotation and [field recording guide](game/FOLEY.md) for effects. Local recordings are ignored by Git.
