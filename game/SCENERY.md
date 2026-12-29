# Generating scenery

The browser builds models from recipes in this repository. Coordinates are in metres with Y up and Z forward. Keep the origin of a plant or rock at its contact with the ground. Placement uses a separate seed from riding and collisions.

| Source | What to edit |
| --- | --- |
| `engine/sculpt.blood` | Cross sections, strata and angle-weighted normals |
| `src/sculpt.js` | Shared geometry helpers and the Blood interface |
| `src/sculpt-trees.js` and `src/sculpt-strata.js` | The 21 habitat families, their detail levels and foliage sockets |
| `src/sculpt-props.js` and `src/spatial-sculpt-props.js` | Reef arch, sea fan, kelp, cactus and sandstone profiles and placement |
| `src/sculpt-brig.js` and `src/sites-reef.js` | The wreck and its location on the reef |
| `src/field-details.js` and `src/spatial-craft.js` | Smaller plants, rocks and field ornaments |
| `src/spatial-hollow-passage.js` | Redwood roots and trilliums |

The same generators run in the scenery worker and the foreground fallback. Shared prototypes are cached on first use. Editing a generator changes the next build without exporting a mesh. Keep each level anchored to the same point. Levels 0, 1 and 2 mean far, middle and near.

Run `node tests/sculpt.cjs` and `node tests/sculpt-props.cjs` for a quick geometry check. Recompile changes to Blood using the pinned compiler as described in the README. A recipe-only change requires just the ordinary client build.
