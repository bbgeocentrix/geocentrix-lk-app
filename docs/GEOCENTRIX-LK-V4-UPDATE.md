# GEOCENTRIX-LK Android companion — V4 update

**App version:** 1.2.0  
**Website source:** `https://geocentrix-lk.up.railway.app`  
**Scope:** Expo / React Native Android (and tablet / TV-capable) companion. Website remains the live content source. Main project structure preserved.

## What changed in V4

### Navigation & exit
- Hardware Back checks WebView history first (previous pages available → go back).
- If there is no WebView history and the current section is not Home, Back returns to Home (`/index.html`).
- Exit confirmation (double-press within ~2s + dialog) only when already on Home with no previous pages.
- On confirmed Exit, embedded WebView cache and history are cleared before the process ends.

### Layout
- Reduced header, section chip, content, browser chrome, and bottom-bar padding/margins so the WebView uses more of the screen on phones and tablets.

### Downloads
- In-app download manager still shows filename, source, percent, size, and approximate speed.
- When notification permission is granted, progress is also mirrored to an Android notification (throttled) with percentage and status.
- HTTPS + extension allowlist policy unchanged (MP4, MP3/M4A, PDF, JPG/PNG/WebP, ZIP). Files stay in app-private storage.

### Media / settings
- **Orientation:** Sensor/auto, landscape lock, or portrait lock (persisted; cycle control in Settings).
- **Auto PiP:** Toggle in Settings. When on, leaving the app while a site HTML5 video is playing requests Picture-in-Picture if the OS and player allow it.
- **Video helpers:** Optional double-tap left/right seek (~10s) on site-owned HTML5 `<video>` elements. Does not control third-party players, system volume, or brightness.
- Background audio / media notifications remain limited by the website player and Android; the app requests related permissions but does not invent a full system media session for every embedded player.

### Loading
- WebView continues to use `cacheEnabled={false}` / `LOAD_NO_CACHE` for a fresh-network load path (no fabricated “20x/100x” multipliers).
- Loading overlay and progress bar retained; freeze on failed loads still surfaces the retry UI.

### Platform / build
- `minSdkVersion` **26** (Android 8.0) through modern targets (`targetSdkVersion` 35).
- ABIs: `armeabi-v7a`, `arm64-v8a`, `x86`, `x86_64` (phones, tablets, many TV boxes, emulators).
- GitHub Actions workflow + `eas.json` for multi-ABI **APK** builds via Expo Application Services.
- Version bumped to **1.2.0**.

### Docs
- This file + README build guide for GitHub Actions / EAS.

## Honest limits (unchanged policy)

- This Expo project produces **Android APK/AAB** (and web preview). It does **not** emit signed `.ipa`, Windows `.exe`, macOS `.dmg`, Linux `.AppImage`, Tizen `.wgt`, webOS `.ipk`, or similar from one codebase without separate native toolchains and certificates.
- “20x download” / “100x loading” are not real multipliers; the app uses no-cache loading and normal HTTPS transfers.
- Custom slide-to-control volume/brightness and a full custom video player chrome over arbitrary third-party embeds are not fully available inside a security-hardened WebView shell without a native player rewrite.
- Phone-state, contacts, camera, microphone, and broad shared-storage permissions are intentionally **not** requested.
- Security checks are defense-in-depth, not antivirus.

## How to build APKs (summary)

1. Create an Expo account and install EAS CLI: `npm i -g eas-cli`
2. `eas login` then `eas build:configure`
3. Store `EXPO_TOKEN` as a GitHub Actions secret.
4. Run the **Android multi-ABI APK** workflow (or `eas build -p android --profile preview`).
5. Download APK artifacts from the Expo dashboard / workflow summary.

See the repository README for more detail.
