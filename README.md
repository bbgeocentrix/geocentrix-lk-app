# GEOCENTRIX-LK App

Android (phones, tablets, TV boxes) companion for the GEOCENTRIX-LK website.  
Package: `bb.geocentrix.lk.app` · Scheme: `geocentrixlk` · Version **1.5.0** (V6.1)

Website: https://geocentrix-lk.up.railway.app

## Features (V6.1)

- Embedded WebView browser for official GEOCENTRIX-LK hosts
- Custom full-screen video player (toolbar, PiP, speed, mute, seek, gestures)
- Device-volume gesture + brightness gesture in full screen
- Background play with player notification (title, progress, play/pause/stop)
- Auto PiP / notification player when the app is minimised
- Downloads with progress notifications + history
- Privacy & security: app lock password, device re-lock, optional biometric
- Cache / history size limits (50 MB → 1 GB) with auto-clear
- Profile panel: local account info, export/import non-secret site data, download history
- Double-back exit confirmation (Cancel | Exit)
- Multi-ABI APKs + Windows EXE workflow

## GitHub build guide (APK)

1. Push this repo to GitHub.
2. Open **Actions** → workflow **Android APKs**.
3. Click **Run workflow** (or push a tag).
4. When the run finishes, download artifacts:
   - `GEOCENTRIX-LK-armeabi-v7a.apk`
   - `GEOCENTRIX-LK-arm64-v8a.apk`
   - `GEOCENTRIX-LK-x86.apk`
   - `GEOCENTRIX-LK-x86_64.apk`
   - `GEOCENTRIX-LK-universal.apk`

### Release tag (APK attached to GitHub Release)

```bash
git tag v6
git push origin v6
```

Any tag matching `v*` works (`v5`, `v6`, `v1.5.0`, …).  
The tag pattern is set in `.github/workflows/android-build.yml` under `on.push.tags`.

Local alternative:

```bash
pnpm install
pnpm prebuild:android
pnpm apk:all
```

## Windows EXE build

Workflow file: `.github/workflows/pc-build.yml`

1. Actions → **Windows EXE** → Run workflow  
   (or push the same `v*` tag).
2. Download the `GEOCENTRIX-LK-windows-exe` artifact (installer when Electron export succeeds).

Supports Windows 10 and Windows 11 (x64).

## Privacy notes

- Password lock stores only a one-way hash on-device (SecureStore / AsyncStorage).
- Profile export skips tokens, passwords, and session keys.
- No phone-state, contacts, or broad storage permissions.

## Stack

Expo 58 · React Native · TypeScript · expo-router · WebView · Notifications · SecureStore

Created by **BIG BOSS** · Powered by GEOCENTRIX-LK
