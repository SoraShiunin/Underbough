# Redwood Hollow

In solo Endless, a twisted root and white trillium grow beside large side openings on the surface Redwood trail. The plants stand on the far bank, leaving the bypass clear. Their placement has no effect on collisions or the location of a drop.

The public build includes the [root and flower meshes](assets/hollow-passage/mesh-pack.json) and uses the existing wood and stone surfaces. The meshes are adaptations of **Twisted Root Sculpture** and **White Trillium Cluster** by Safirey, created with Meshy 6 Lite under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Retain [the attribution and change history](ASSETS.md#redwood-hollow) when distributing the adapted assets.

## Optional artwork and sound

Place any additions you have rights to use in `assets/hollow-passage/`. Run `python -B build-multi.py` from the game directory to embed them. The game makes no network requests for these files.

| File | Format and effect |
|---|---|
| `redwood-passage-bark.webp` | Seamless bark for the upper shaft rings and root. A 480 × 480 opaque tile fits the existing texture atlas. |
| `redwood-wet-slate.webp` | Seamless slate beneath the wood. This layer requires the bark tile. The two WebP files share a 160,000-byte budget. |
| `redwood-passage-creak.mp3` | Optional proximity cue. A dry mono clip of 0.45–1.2 seconds works well. The file limit is 24,000 bytes. |

The creak plays once per approach and follows pause and mute. Add credits for any new media to [ASSETS.md](ASSETS.md) and [the game credits](src/game.html).

## Mesh format

Each entry under `parts` contains vertices `v` and triangular faces `f`. Each vertex stores `[x,y,z,u,v]` with Y up, X and Z in the range −0.5 to 0.5 and Y between 0 and 1. Each face stores three zero-based vertex indices followed by red, green and blue values from 0 to 255. The entire JSON file must fit within 100,000 bytes.

| Part | Maximum triangles |
|---|---:|
| `root` | 360 |
| `flowerA` | 112 |
| `flowerB` | 112 |
| `prop` | 96 |

The renderer allows up to 156 plant triangles in each 16-metre cell, separate from the root. See [the build validator](build.py) for the schema and [the placement code](src/spatial-hollow-passage.js) for the terrain fit and material selection.

Run `node tests/redwood-passage.cjs` and `node tests/redwood-strata.cjs` to check the optional materials, placement and cue logic with local fixtures.
