# Building Underbough

Use the Blood **0.0.23** compiler with a Windows x64 native toolchain. This revision uses one shared game loop for Windows and Android. The platform bindings live in Blood files. An operating system, hardware drivers and build tools are still required.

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
| Pause | Escape or P | Tap pause or use Android Back |
| Camera | C | Tap the camera control |
| Replay | R on pause or results | Choose Replay |
| Freecam | WASD, Q / E, drag and scroll | Move on the left pad, drag to look, pinch to zoom and use the height arrows |

Freecam is available from the main menu and during a paused solo Endless ride outside a hollow. Use Freeze and Time of day, or F and T, to control the scenery. Camera movement stays near the ball. Ride announcements are opt-in. The HUD fades away unless pinned.

## Races and saves

Solo trials keep a local ghost and 100 m splits. Daily routes use the calendar date in Lisbon and a local top five. Practice supports one to seven computer riders. For a LAN race, the host enters their own private IPv4 address. Guests enter the host's address. The default UDP port is 22471. The host starts the race when everyone is ready. Use a trusted network. Rooms support up to eight people and do not provide public matchmaking, remote leaderboards or cloud saves.

Native Windows saves live under `%LOCALAPPDATA%/Safirey/Underbough`. Android stores progress in the application's private files directory. On first launch after a same-signature update, the Android reader attempts to import compatible biome progress, discoveries, motion, ball and HUD settings from the previous app's own offline storage. It leaves the original store untouched. Previous browser profiles, trial ghosts and online scores are separate. Uninstalling or clearing app data removes the app's local saves.
