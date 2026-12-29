# Biome mesh packs

Underbough ships the meshes it draws. The browser, Android wrapper and Python
build use the checked-in JavaScript data directly. No modelling application,
export service or editable scene file is required. The Blender names on some
files and functions record the origin of these meshes.

## Habitat pack

[Habitat data](src/habitat-pack.js) contains 21 models at three levels of
detail. [The habitat renderer](src/spatial-habitats.js) handles placement
and attaches foliage at sockets.

The pack covers a fallen redwood arch, sword fern, old-growth redwood, aspen, maple, willow, mangrove, glacial arch, chalk arch, sandstone window, mesa, basalt columns, ice spires, slate, salt, luminous mushroom, antler coral, table coral, date palm, fir and bamboo. The three arches each have a continuous shell around a different opening. Their bases extend below the local bank or sea surface.

Use level 0 for far, 1 for middle and 2 for near. The common pivot sits on the ground, or midway between two grounded feet. Preserve vertex colour, surface, grain and sockets when replacing a model. A socket stores the game-space tip, size, foliage kind and angle. Keep sockets attached when moving their parent branches.

The three levels can have different numbers of branches or rock spires. For a placed habitat, WebGL holds level 2 and the software renderer holds level 1 for the whole approach. Each placement fades at the distant edge of its own range. Props embedded in generated scenery use the levels requested by the scenery builder.

The pack stores indexed triangle data in model space. Each vertex has three signed 16-bit positions at 768 units per metre, three signed normal bytes, three colour bytes, a surface byte and two signed 16-bit texture coordinates. Individual models decode on demand. The renderer adds matching foliage or fans at the sockets, then shares each model across placements. With those additions the largest meshes measured 368, 1,594 and 3,190 triangles against limits of 450, 1,600 and 3,200. Use the same three budgets after changing an attachment.

## Reef and desert pack

[Prop data](src/blender-prop-pack.js) holds five models. The [importer](src/spatial-blender-props.js) checks the schema, materials and triangle limits.

| Pack key | Far | Mid | Near | Default renderer material |
|---|---:|---:|---:|---|
| seaFan | 66 | 122 | 246 | Two-sided diffuse foliage |
| kelp | 64 | 154 | 232 | Two-sided diffuse foliage |
| cactus | 64 | 122 | 208 | Two-sided diffuse foliage |
| sandstone | 36 | 114 | 198 | Grain-shaded rock |
| reefArch | 60 | 148 | 252 | Pitted reef, material 28 |

The fifteen meshes use normalized model coordinates, per-vertex color and packed normals, about 65 KB raw. The near mesh defines the common bounds. The lower levels keep the same ground anchor and dominant silhouette, dropping shorter blades, twigs, chips and ribs. The far, middle and near caps are 80, 155 and 256 triangles.

In Underwater, one arch replaces a mound in each 64 m group of scenery cells. A separate seed stream fixes the side, size and yaw. Two bank samples set the rise per metre along the arch's local X axis. The importer takes this optional grade after the material override, before calculating normals. Sparse proxies use the middle mesh. Dense ones use the far mesh so the complete patch fits within 490 triangles. Near patches retain the 4,410 triangle limit. Missing arch data leaves the procedural mound in place.

## Check the pack

From the `game/` directory, check the source data and assembled page.

```sh
node tests/blender-props.cjs
python -B build-multi.py
node tests/blender-props.cjs dist/client/index.html
```

The pack stores Y-up coordinates at 4,096 steps per dimension and 8-bit RGB. Each `n` triple stores the vertex normal in the shared normalized frame as signed integers from −127 to 127. During placement, the importer transforms normals by the inverse transpose of the instance scale, grade and rotation. UMesh blends those normals with face normals near creases.

## Place a prop in scenery

```js
const faces = globalThis.ubBlenderFaceCount?.(key, lod) || 0;
const applied = faces && faces <= remainingBudget
  ? globalThis.ubBlenderProp(mesh, key, lod, worldAnchor, yaw, width, height, depth)
  : 0;
```

Pass a grounded world position `[x,y,z]` as the anchor. Width, height and depth are full extents in metres. Yaw rotates around +Y in radians. A slightly sunk anchor helps on uneven ground. Budget about 0.73 × the larger horizontal size for a rotated footprint. Placement and the deterministic gameplay seed stay with the caller, independent of detail level.

If the importer returns zero, use the procedural fallback. For underwater materials, pass 27 for kelp or 28 for sea fan as the optional material override. The importer supplies local UVs for these two choices. Keep decorative props off the playable tread and clear of collision geometry.
