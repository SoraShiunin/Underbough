# Underbough Offline for Android

This wrapper bundles the browser game in an APK for Android 8.0 or later.
Use a current Android System WebView. The package ID is `org.underbough.offline`,
so it installs alongside the original app and keeps its own saves.

The WebView streams the compressed game page, images and music from the APK
under `https://underbough.invalid/`. Missing media returns a local error.
The manifest requests no internet permission. Multiplayer and online
leaderboards are unavailable. Tapping an external credit can open a browser.

## Build on Windows

Install Python 3.12, PowerShell 7, JDK 21, Android SDK Platform 36 and Android
SDK Build Tools 36.1.0. Set `JAVA_HOME` to your JDK directory and `ANDROID_HOME`
to your SDK directory, or pass `-Jdk` and `-Sdk` to the script.

From the repository root, run these commands for your first build.

```powershell
python -B game/build-multi.py --sites
pwsh -NoProfile -File ./android/build.ps1 -CreateKey
```

The first command prepares `game/dist/client/underbough.bin` and its matching
`game/dist/client/media/` files locally. The second creates your signing
identity and packages the page with only the WebP, JPEG (`.jpg`) and MP3
files it references. Each filename must use the first 32 lowercase hexadecimal
characters of its SHA-256 digest. The script checks the signature, ZIP alignment
and full SHA-256 digest of every game asset in the signed APK. Install the
resulting `outputs/Underbough-Offline.apk` on your device.

## Update an installation

Keep the ignored `android/private/` directory private and backed up. Its
password is protected by Windows DPAPI for the Windows profile that created
it. Keep access to that profile. Never commit signing files or include them
in a release.

For updates, keep the same package ID and signing identity. Increase
`versionCode` and set `versionName` in `AndroidManifest.xml`, rebuild the
client, then run `pwsh -NoProfile -File ./android/build.ps1` without
`-CreateKey`. Install over the previous APK to preserve local progress.
Uninstalling or clearing app storage removes local saves.
