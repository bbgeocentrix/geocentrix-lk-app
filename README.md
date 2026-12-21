# GEOCENTRIX-LK companion app (Expo / React Native)

Android shell for **https://geocentrix-lk.up.railway.app**

| | |
|--|--|
| **Version** | 1.4.0 (V6) |
| **Package** | `bb.geocentrix.lk.app` |
| **Scheme** | `geocentrixlk` |
| **Owner** | BIG BOSS |
| **Android** | 8.0+ (API 26) · phones, tablets, Android TV, Chromebook / PC Android runtimes |

## Build the APKs on GitHub (recommended — no Expo account needed)

1. Create a GitHub repository and push this whole folder to the `main` branch.
2. Open the repo → **Actions** → **Android APKs** → **Run workflow**.
3. Wait for the 5 jobs (about 15–30 minutes). Open the finished run → **Artifacts** and download:

| File | Use it on |
|------|-----------|
| `GEOCENTRIX-LK-armeabi-v7a.apk` | old 32-bit ARM phones/tablets/TV boxes |
| `GEOCENTRIX-LK-arm64-v8a.apk` | almost all modern phones, tablets, TV boxes |
| `GEOCENTRIX-LK-x86.apk` | x86 emulators, some Intel Android devices |
| `GEOCENTRIX-LK-x86_64.apk` | 64-bit x86 emulators, PC Android runtimes (BlueStacks, WSA-style) |
| `GEOCENTRIX-LK-universal.apk` | one file that contains every ABI (largest) |

4. To publish files on a **GitHub Release**, push a tag: `git tag v1.4.0 && git push origin v1.4.0` — the APKs are attached automatically.

The APKs are signed with the auto-generated debug key, so they install directly (enable "Install unknown apps"). For Play Store or updates-over-updates use your own keystore (keep the same one every time).

## Build locally

Needs Node 20+, pnpm, JDK 17, Android SDK:

```bash
pnpm install
bash scripts/build-apks.sh      # writes ./apk-out/*.apk
```

Dev server: `pnpm dev`, run on a device: `pnpm android`, checks: `pnpm check`, `pnpm test`.

## Other build paths

- **EAS (optional):** `.eas/workflows/*.yml` and `eas.json` still work (`eas build -p android --profile preview`).
- **Windows PC:** install the `x86_64` or `universal` APK in an Android runtime. A native `.exe` / `.dmg` / `.ipa` is a different toolchain and is not produced by this project.

## Website hosting

Embed only. The site can live on Railway, GitHub Pages, Vercel, Cloudflare Pages or any free host (HTML/JS/Node/Python/Docker).

## What is new in V6

See `docs/GEOCENTRIX-LK-V6-UPDATE.md` and `GEOCENTRIX-LK-V6-Update-Info.txt`.
