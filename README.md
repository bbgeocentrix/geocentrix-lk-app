# GEOCENTRIX-LK companion app (Expo)

Android shell for **https://geocentrix-lk.up.railway.app**

| | |
|--|--|
| **Version** | 1.3.0 (V5) |
| **Package** | `bb.geocentrix.lk.app` |
| **Scheme** | `geocentrixlk` |
| **Owner** | BIG BOSS |

## EAS dependency installation

The project uses **pnpm 9.12.0** (`packageManager` in `package.json`). The EAS
profiles enable Corepack and pin pnpm 9.12.0. `pnpm-lock.yaml` is included so EAS
detects pnpm instead of falling back to Yarn Classic. The first EAS install is
temporarily allowed to refresh this starter lockfile because the source archive
did not include a complete dependency lock.

For reproducible local and cloud builds, generate the complete lockfile from the
project root and commit the resulting `pnpm-lock.yaml`:

```bash
corepack enable
corepack pnpm@9.12.0 install
```

After committing the complete lockfile, remove `EAS_NO_FROZEN_LOCKFILE` from
the `development`, `preview`, and `production` profile environments in `eas.json`
to restore frozen-lockfile installs.

## Local development

```bash
pnpm install
pnpm dev
pnpm android
pnpm check
pnpm test
```

## GitHub Actions → multi-ABI Android APK

Workflow: `.github/workflows/android-build.yml`

1. Push this repo to GitHub.
2. [expo.dev](https://expo.dev) → project with package **`bb.geocentrix.lk.app`**.
3. Create access token → GitHub secret **`EXPO_TOKEN`**.
4. Run **Actions → Android multi-ABI APK**, or:

```bash
npm i -g eas-cli
eas login
eas build:configure
eas build -p android --profile preview
```

### Expected APK outputs

| File (typical) | Target |
|----------------|--------|
| `*-armeabi-v7a-*.apk` | Older / 32-bit ARM phones |
| `*-arm64-v8a-*.apk` | Modern phones, tablets, many Android TV boxes |
| `*-x86-*.apk` / `*-x86_64-*.apk` | Emulators / some PC Android |
| Universal (optional) | Single fat APK with all ABIs |

`app.config.ts` sets **minSdk 26** (Android 8.0+) and those ABIs.

### Not built here

`.ipa`, `.exe`, `.dmg`, `.AppImage`, Tizen `.wgt`, webOS `.ipk` need separate native projects and signing. iOS can be added later with an EAS iOS profile and Apple certificates only.

## Website hosting

Embed only. Host the site on Railway, Vercel, Cloudflare Pages, or any free host with HTML/JS/Node/Python/Docker as you prefer.

## V5 notes

- Package renamed to **`bb.geocentrix.lk.app`**
- Back, downloads, PiP, orientation, video helpers, larger WebView — see `docs/GEOCENTRIX-LK-V5-UPDATE.md`

## Security

HTTPS trusted host, confirmed external links, download allowlist, private storage. Not antivirus.
