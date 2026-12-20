# GEOCENTRIX-LK Android companion — V5 update

**App version:** 1.3.0  
**Package / application id:** `bb.geocentrix.lk.app`  
**Deep-link scheme:** `geocentrixlk`  
**Website source:** `https://geocentrix-lk.up.railway.app`  
**Scope:** Expo / React Native shell. Main structure preserved.

## V5 changes

### Identity
- Android package and iOS bundle id changed from the previous Manus-style id  
  `space.manus.geocentrix.t027207587983919` → **`bb.geocentrix.lk.app`**
- App slug: `geocentrix-lk`
- Scheme: `geocentrixlk` (stable, no timestamp)

### Carried from V4 (still present)
- Back: WebView previous page → else Home → double-tap Exit only on Home with no history; cache clear on exit
- Reduced chrome for larger WebView
- Download manager + % / speed + optional progress notification
- Orientation (sensor / landscape / portrait)
- Auto PiP toggle
- Video helpers (double-tap skip on site HTML5 video)
- No-cache WebView load path
- minSdk 26 (Android 8+), ABIs: armeabi-v7a, arm64-v8a, x86, x86_64
- GitHub Actions + EAS APK pipeline

### Build artifacts this project can produce
| Artifact | Supported |
|----------|-----------|
| armv7 APK | Yes (armeabi-v7a) |
| arm64 APK | Yes (arm64-v8a) |
| x86 / x86_64 APK | Yes (emulators / some PC Android) |
| Universal / fat APK | Optional via EAS/Gradle |
| AAB for Play Store | Yes (change `buildType` if needed) |
| .ipa | Separate EAS iOS profile + Apple certs only |
| .exe / .dmg / .AppImage / .wgt / .ipk | **Not** from this Expo app |

### Permissions (intentional set)
- INTERNET, ACCESS_NETWORK_STATE, POST_NOTIFICATIONS, WAKE_LOCK  
- FOREGROUND_SERVICE, FOREGROUND_SERVICE_MEDIA_PLAYBACK  
- No phone-state, contacts, camera, microphone, or broad shared storage

### Limits (unchanged honesty)
- “20x download” / “100x loading” are not real multipliers; the app uses no-cache loading and normal HTTPS.
- Full custom volume/brightness gesture overlays and a system media session for every third-party player are not guaranteed inside WebView.
- Website remains the content source; theme/live sync is the site’s responsibility.

## Build with GitHub Actions

1. Push this repo to GitHub.  
2. Expo account → create project matching package `bb.geocentrix.lk.app`.  
3. Add secret **`EXPO_TOKEN`**.  
4. Run workflow **Android multi-ABI APK** or:  
   `eas build -p android --profile preview`

See root **README.md**.
