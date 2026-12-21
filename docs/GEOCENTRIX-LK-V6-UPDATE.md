# GEOCENTRIX-LK V6 (app 1.4.0)

Built on V5 without changing the main structure (one WebView screen, drawer, bottom bar, settings/about/account panels).

## Added / fixed in V6

### Full-screen video
- ⛶ button appears over site `<video>` elements; opens a **custom full-screen player** (page-side, so the toolbar always shows).
- Toolbar: close, **rotate** (cycles sensor auto → landscape → portrait), picture-in-picture, speed, ±10 s, seek bar, time.
- Full screen starts in **sensor auto-rotate**; app chrome and Android navigation bar are hidden; system brightness restored on exit.
- Gestures (each can be switched on/off in Settings): **brightness** (left half), **volume** (right half), **slide to skip**, **double-tap skip** (left/right ±10 s, centre = play/pause).
- Hardware back leaves full screen first.

### Background play + notifications
- Pages are told they are still visible, and an unwanted automatic pause right after minimising is undone → audio keeps going.
- **Player notification** with title, play/pause state and Play/Pause + Stop buttons.
- **Download notification** updated in place (bar, %, MB, MB/s) instead of a new notification each time.
- Settings toggles for each of these.

### Downloads
- Download manager lists **recent downloads** (name, host, size, status, date) besides the live progress card.
- Allow-list widened (more video/audio/doc/archive types and `.apk`/`.apks`/`.xapk` with an extra warning). Executables and scripts stay blocked. HTTPS only.

### Back button
- Overlay → previous page → Home → on Home with no history: first back shows "Press back again to exit", second back (within 2 s) shows the **Exit / Cancel** dialog. Exit clears cache and history.

### Layout, theme, account
- Menu button moved into the top row; extra header row and footer caption removed → larger WebView. Chrome disappears in full screen.
- **Website theme sync:** app background follows the site's `theme-color` / body colour and updates live.
- **Account icon:** shows local, non-secret profile values the website stored on the device (tokens/passwords are never read).
- Returning from background never reloads the page.

### Settings
- New groups: video player & gestures, background/notifications/theme, **permissions & access** (internet/network state, notifications, background run, battery-optimisation shortcut, PiP, app-info shortcut).
- Added manifest permissions: `ACCESS_WIFI_STATE`, `CHANGE_NETWORK_STATE`, `VIBRATE`, `REQUEST_IGNORE_BATTERY_OPTIMIZATIONS` (plus V5's internet, network state, notifications, wake lock, media foreground service).

### Devices
- Config plugin `plugins/with-android-extras.js`: Android TV launcher entry, touchscreen optional, resizable activity (tablet / PC runtimes), PiP flag, rotation config changes.
- ABIs: armeabi-v7a, arm64-v8a, x86, x86_64, universal. minSdk 26.

### Build
- `.github/workflows/android-build.yml` now builds all APKs on GitHub runners with Gradle (no Expo token). `scripts/build-apks.sh` does the same locally.
- Fixed: `expo-file-system` was imported but missing from `package.json`; added with `expo-brightness`, `expo-navigation-bar`, `expo-intent-launcher`.

## Not done (and why)
- **"20x download" / "100x loading":** not real multipliers. Loading skips the HTTP cache (fresh content); downloads are a single HTTPS stream with live progress. Segmented multi-connection download needs a native module — not added untested.
- **Automatic PiP on Home press:** needs Android Activity code (`onUserLeaveHint`). V6 requests PiP from the page when the app is minimised and from the toolbar button; it works only where the device's WebView supports it. Videos inside third-party iframes (YouTube etc.) cannot be controlled.
- **Volume gesture** changes the video's own volume (0–100% of the phone volume), not system volume.
- **True background guarantee:** WebView has no foreground service; Android may still stop playback on aggressive battery managers → use the battery-optimisation shortcut in Settings.
- **Phone-state / contacts / overlay / broad storage permissions:** not requested — nothing uses them.
- **.ipa / .exe / .dmg / Tizen / webOS:** separate toolchains; not produced here.
- **Other code languages (Go, Rust, Python…):** this is an Expo (TypeScript) project; rewriting it in other languages is a different project.
- **Not compiled in this session.** The code was syntax-checked and the injected script and manifest plugin were tested in isolation, but the APKs themselves must be built by the GitHub workflow. If a dependency version differs, the workflow runs `expo install --fix`; send the log if anything fails.
