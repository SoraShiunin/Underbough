# Journey art

The seventeen regions use the same saves, unlock order and movement model. In Endless, the shape that signals each interaction depends on the region. A bank is a patch of loose material. A raised obstacle crosses the lane at an angle. A slick is a shallow patch that changes rolling resistance. An opening leads to the next trail.

| Region | Loose material | Raised obstacle | Slick | Opening | Scenery and weather |
|---|---|---|---|---|---|
| Redwood Trails | Needles and cones | Split redwood | Resin | Heartwood hollow | Split sequoias, sun motes and fireflies |
| Fern Basin | Fern fronds | Mossy rhizome | Spring seep | Fern grotto | Terraced cascades, fiddleheads and fern spores |
| Birch Run | Paper bark | Silver birch | Sap | Chalk dell | Forked white trunks, catkins and swallows |
| Granite Shelf | Mica scree | Granite fault | Mineral film | Quartz cleft | Fractured slabs, wind-cut pines and mica gusts |
| Maple Vale | Maple leaves | Maple bough | Maple sap | Root cellar | Copper crowns and winged seeds |
| Alder Marsh | Lily pads | Alder knees | Duckweed | Peat sink | Hanging willows, dragonflies and low mist |
| Ochre Gorge | Shale flakes | Sandstone ledge | Ochre wash | Sandstone bowl | Open rock windows, circling kites and dust fronts |
| Snowline | Powder | Pressure ice | Black ice | Ice crevasse | Blue ice outcrops, frosted firs, snow and auroras |
| Bamboo Hollow | Split sheaths | Jointed culms | Dew | Cane well | Arched bamboo, drifting ribbons and lantern bugs |
| Heather Coast | Sea thrift | Gorse | Tide mirror | Sea cave | Chalk stacks, gulls and windblown spray |
| Silvercanopy | Mooncaps | Bracket fungi | Mycelium | Spore chimney | Veiled fungi, moths and luminous spores |
| Estuary Tangle | Propagules | Mangrove roots | Tidal mud | Tidal sink | Stilt-root mangroves, herons and drifting seeds |
| Basalt Breakers | Limpets | Basalt sill | Sea pool | Blowhole | Column fields, terns and sea foam |
| Underwater | Scallops and sea stars | Elkhorn coral | Silt | Blue hole | Reef arches, barrel sponges, bubbles and manta rays |
| Erg Dunes | Tumbleweed | Slipface | Loose sand | Sand funnel | Crescents, wind-carved rocks and ribbons of sand |
| Painted Badlands | Clay plates | Folded strata | Clay slip | Clay sink | Eroded spurs, flowering yucca and red dust |
| Salt Playa | Halite | Upturned crust | Brine | Halite eye | Broken salt rims, glints and shorebirds |

## Where the trail meets the terrain

Redwood Trails keeps the bark rim of the fallen log. The other regions meet the rolling surface at the edge of the tread. `uTrailBanks` in `src/spatial-trail.js` extends the surface into soil, scree, drifting sand or a tidal margin. Keep the centreline, edge and obstacle coordinates tied to the simulation. Change the surrounding slope and the material blend to vary how wide the worn path appears.

For roots and loose rock, sample the actual ground triangles. A tall bank can put a prop well above the waterline even when its centre sits on the beach. The right banks on Heather Coast and Basalt Breakers open into the sea. Sample the same tide for the shore and water, use the shore distance for foam, and keep land plants on the dry side.

Painted Badlands and Ochre Gorge share the seeded erosion profile in `src/spatial-biome-deserts.js`. Vary the width, the undercut and the spread of the lower slopes while keeping the foot buried. Preserve the main silhouette at all detail levels. The salt rims and the long dune crests deliberately stay low.

## Edit the scenery

- `src/biome-worlds.js` defines the pigments, climate and local labels. Keep the existing biome order. Field transitions follow the route's blend interval.
- `src/spatial-craft.js` contains sweep, loft, frond, shell and coral geometry. `src/spatial-contacts.js` binds it to the four existing collision types. `src/spatial-obstacles.js` generates each specimen in its existing terrain cell. The [Workshop](WORKSHOP.md) edits the material, outline family, accents and cue for each contact in `src/landscapes.js`. Place small props against `uDetailTread` and use the same lip stations as the opening for the first wall ring.
- `src/spatial-landmarks.js` uses bank triangles for feet and roots. Both views use a common layout seed. Extra detail draws from a separate random stream. The reef uses the packed Blender limestone arch alongside procedural kelp, fish and coral in `src/spatial-biome-underwater.js`.
- `src/spatial-effects.js` handles local weather, visitors, contact debris and emissive light positions. The route and physics generators have their own random streams. `src/habitat-audio.js` creates short material cues on the existing audio bus.
- `src/spatial-world-shaders.js` supplies shared motion for the shadow and colour passes. It also supplies local terrain grain, material responses and depth-based light scattering. `src/spatial-sky-quality.js` draws the sky and submerged surface. `src/spatial-light.js` handles highlights, shadows and light reflected from the terrain.
- `engine/draws.blood` schedules the WebGL2 passes through `src/spatial-gpu.js`. On supported fine-pointer devices the existing post-processing path also extracts bright areas and blurs them at one sixth of the frame width and height. Coarse pointers skip this allocation. The standard WebGL and software paths use the same geometry, weather palette and moving light, with simpler shading.
- `src/biome-stamps.js` supplies the travel menu illustrations. Change picker text in `src/biomes.js`.

## Time, weather and motion

The 258-second clock drives the astronomical lighting. Weather interpolation must copy colour arrays before tinting them. Mutating a shared sky keyframe produces a cumulative cast across frames. The lamp follows the sun, then the moon, with a minimum angle on the horizon for projection stability. Underwater the direction bends toward vertical. Red light attenuates faster than blue as depth increases. The weather envelope drives snow, desert dust and underwater swell in place of rain. Silvercanopy growth and blue holes cast local light on the ball and nearby surfaces in the Blood renderer.

Reduced motion suppresses the particle fields, impact debris and wing or blade motion. Time Trials retain the original fixed course, dry light and timings. Obstacles there use the Redwood artwork and sounds. Multiplayer progression, saved route editions, record keys and physics are outside the art modules.

## Build

Run `python build-multi.py` from the source directory. The offline client is `dist/client/index.html`. One embedded Blood module supplies both gameplay and the render graph. Blender is only needed to change packed models, as described in [BLENDER-PROPS.md](BLENDER-PROPS.md).
