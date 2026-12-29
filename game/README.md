# Building Underbough

The simulation, world generation, menus, drawing commands, saves and audio mixer share a single Blood codebase across browsers, Windows and Android. Build on Windows x64 with **Blood 0.0.23**. Set BLOOD_BIN to the compiler executable or put it on PATH.

## Browser

[Play online](https://underbough.safirey.com/) in a browser with WebAssembly and WebGL 2. Press Enter or tap Endless to begin. Steer with A and D or drag on the trail. Tap to reveal the pause button on a touchscreen.

To run your own copy, use the compiler's WebAssembly toolchain and a static HTTP server. From `web/pack` run the following in PowerShell.

```powershell
blood build webpack.main --release -o pack.exe
.\pack.exe --game ../..
python -m http.server 8080 --bind 127.0.0.1 --directory ../../dist
```

Open [localhost](http://127.0.0.1:8080/). The last command is an example of a local server. To host elsewhere, serve the contents of `dist` over HTTPS, ideally with `application/wasm` for the module. Use a dedicated output directory and keep `build/web-generated.txt` to let the packer recognize its previous output.

The Blood packer bundles available WAV and MP3 files. Pass `--silent` to omit recordings. Synthesized effects work without them. Audio starts after a user gesture. The browser bridge loads the module and resources and connects its imports to WebGL 2, input events, Web Audio and local storage.

Browser progress stays in this browser profile on this origin. On first use the game reads compatible previous web saves, including unlocks, ball settings and trial ghosts. It writes its own keys under `underbough.blood.v1.` and leaves the originals intact. Clearing site data removes these saves. Native saves and server records remain separate.

The browser supports solo rides, Freecam, ghost trials, daily courses with local records, and practice against up to seven computer riders. Private UDP rooms require the Windows or Android version. The browser player has no online matchmaking or global leaderboard.

## Windows

From `engine`, run `blood build underbough.main --release -o ../Underbough.exe`. Launch `Underbough.exe` next to `assets`. The app uses Win32, OpenGL, Windows Imaging Component, WaveOut and the Visual C++ runtime. A system WebP decoder enables the title artwork, journal cards and supplemental landscape textures. The procedural world can render without those files.

For a brief, hidden check, run `Underbough.exe --smoke` from the directory containing the executable. It exercises the title, ride, pause and resume actions with transient settings, no sound and no network. Run `blood test -k "recorded v17"` inside `engine` to compare current physics with the three recorded motion fixtures.

## Android

The Windows host needs the Android SDK platform 36, Build Tools 36.1.0, NDK 27.2.12479018 and JDK 21. Put the compiler on PATH or set BLOOD_BIN to its executable. Set ANDROID_SDK_ROOT and JAVA_HOME to the SDK and JDK directories. If ANDROID_NDK_ROOT is set it selects the NDK explicitly.

1. From `pack`, run `blood build pack.main -o pack.exe`.
2. Run `pack.exe --game ..` from that same directory. The packer builds the ARM64 shared library, links the NativeActivity resources, verifies the exported entry point, checks 16 KB alignment and writes `build/Underbough-unsigned.apk`.
3. Sign your own build with Android SDK apksigner. A different signing certificate cannot update an existing installation. Keep your signing material outside the repository. Forks can change the application ID in the packer and its validation check before installation.

The APK targets Android 16 and requires Android 11 or later on an ARM64 device. Android loads `libunderbough.so` directly through NativeActivity. There is no WebView, DEX program or JavaScript runtime. The network permission supports optional LAN races. The Android packer includes the local media under `assets`. Only distribute media that you have permission to share.

## Riding

| Action | Windows | Touch |
| --- | --- | --- |
| Steer | A / D or arrow keys | Drag left or right from anywhere on the trail |
| Speed up | Hold W or Up | Slide the joystick upward |
| Return to minimum speed | Release acceleration | Release the joystick |
| Show the HUD | Move the pointer or press Tab | Tap the trail |
| Pause | Escape or P | Tap pause or use Back in the Android app |
| Camera | C | Tap the camera control |
| Replay | R on pause or results | Choose Replay |
| Freecam | WASD, Q / E, drag and scroll | Move on the left pad, drag to look, pinch to zoom and use the height arrows |

Freecam is available from the main menu and during a paused solo Endless ride outside a hollow. Use Freeze and Time of day, or F and T, to control the scenery. Camera movement stays near the ball. Ride announcements are opt-in. The HUD fades away unless pinned.

## Races and saves

Solo trials keep a local ghost and 100 m splits. Daily routes use the calendar date in Lisbon and a local top five. Practice supports one to seven computer riders. For a native LAN race, the host enters their own private IPv4 address. Guests enter the host's address. The default UDP port is 22471. The host starts the race when everyone is ready. Use a trusted network. Rooms support up to eight people and do not provide public matchmaking, remote leaderboards or cloud saves.

Native Windows saves live under `%LOCALAPPDATA%/Safirey/Underbough`. Android stores progress in the application's private files directory. On first launch after a same-signature update, the Android reader attempts to import compatible biome progress, discoveries, motion, ball and HUD settings from the previous app's own offline storage. It leaves the original store untouched. Previous browser profiles, trial ghosts and online scores are separate. Uninstalling or clearing app data removes the app's local saves.
