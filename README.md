# Underbough

Roll a ceramic ball down a forest trail, dive through a hollow and emerge on a new stretch of terrain. The game has 17 biomes, 23 ball finishes, a 1,100 m time trial with a saved ghost, daily courses, local rivals and private LAN races.

Underbough is a native game for **Windows x64 and Android ARM64**. Every program in this repository is written in Blood, including rendering, input, menus, audio, saves, networking, tests and the Android packer. The game calls system graphics and audio APIs directly. All mesh geometry is generated at runtime. There is no browser build in this revision.

- [Build and controls](game/README.md)
- [Gameplay and procedural world](game/engine/)
- [Android platform bindings](game/android/) and [APK packer](game/pack/)
- [Where to make changes](game/WORKSHOP.md)

Start an Endless descent to unlock new riding routes. The Freecam picker visits all 17 environments immediately, with no change to progression. Solo rides, daily routes and ghost races work offline. To play together on the same private network, open **Race** and choose LAN.

## Licensing

The [MIT license](LICENSE) covers the software and documentation. Commercial forks are welcome. Keep the copyright and permission notice with copies or substantial portions of the software.

[Artwork and fonts](game/ASSETS.md) and [sound recordings](game/FOLEY.md) have separate terms. The public source uses procedural sound and includes no recordings. You can supply compatible local WAV and MP3 files for the mixer.
