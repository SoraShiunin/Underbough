# Underbough

**[Play Underbough in your browser](https://underbough.safirey.com/)**

Roll a ceramic ball down a forest trail, dive through a hollow and emerge on a new stretch of terrain. The game has 17 biomes, 23 ball finishes, a 1,100 m time trial with a saved ghost, daily courses, local rivals and private LAN races.

The same Blood game runs in **browsers, Windows x64 and Android ARM64**. Blood generates the meshes, runs the simulation, draws the menus, mixes the audio and manages saves. The web build compiles Blood to WebAssembly. JavaScript is limited to the browser bridge for startup, events, graphics, audio, assets and storage.

- [Browser bridge and WebAssembly packer](game/web/)
- [Build and controls](game/README.md)
- [Gameplay and procedural world](game/engine/)
- [Android platform bindings](game/android/) and [APK packer](game/pack/)
- [Where to make changes](game/WORKSHOP.md)

Start an Endless descent to unlock new riding routes. The Freecam picker visits all 17 environments immediately, with no change to progression. Solo rides, daily courses and ghost trials use local saves. In a WebGL 2 browser you can also race computer riders. On Windows and Android, open **Race** and choose LAN to play together on a private network.

## Licensing

The [MIT license](LICENSE) covers the software and documentation. Commercial forks are welcome. Keep the copyright and permission notice with copies or substantial portions of the software.

[Artwork and fonts](game/ASSETS.md) and [sound recordings](game/FOLEY.md) have separate terms. The public source uses procedural sound and includes no recordings. You can supply compatible local WAV and MP3 files for the mixer.
