# Redwood Hollow

In solo Endless, a twisted root and white trillium grow beside large side openings on the surface Redwood trail. The plants stand on the far bank, leaving the bypass clear. Their placement has no effect on collisions or the location of a drop.

Edit the [root and flower generators](src/spatial-hollow-passage.js) to change their silhouettes. The original references are **Twisted Root Sculpture** and **White Trillium Cluster** by Safirey, created with Meshy 6 Lite under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Retain [the attribution and change history](ASSETS.md#redwood-hollow) when distributing the adapted assets.

## Optional artwork and sound

Place any additions you have rights to use in `assets/hollow-passage/`. Run `python -B build-multi.py` from the game directory to embed them. The game makes no network requests for these files.

| File | Format and effect |
|---|---|
| `redwood-passage-bark.webp` | Seamless bark for the upper shaft rings and root. A 480 × 480 opaque tile fits the existing texture atlas. |
| `redwood-wet-slate.webp` | Seamless slate beneath the wood. This layer requires the bark tile. The two WebP files share a 160,000-byte budget. |
| `redwood-passage-creak.mp3` | Optional proximity cue. A dry mono clip of 0.45–1.2 seconds works well. The file limit is 24,000 bytes. |

The creak plays once per approach and follows pause and mute. Add credits for any new media to [ASSETS.md](ASSETS.md) and [the game credits](src/game.html).

## Geometry

Keep each root within 360 triangles and the plants within 156 triangles per 16-metre cell. Use the same origin at all distances. See [Scenery](SCENERY.md) for the other model recipes.

Run `node tests/redwood-passage.cjs` after changing the placement or shape.
