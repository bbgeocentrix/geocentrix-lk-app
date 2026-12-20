# GEOCENTRIX-LK Android companion — V3 update

**App version:** 1.1.1
**Website source:** `https://geocentrix-lk.up.railway.app`
**Scope:** Existing Expo/React Native Android companion; website remains the live content source.

## Included

- Hardened the embedded WebView: HTTPS navigation policy, confirmation before external HTTPS links leave the app, rejection of insecure/unknown top-level schemes, mixed-content blocking, local-file access disabled, and pop-up/window-opening restrictions.
- Added a limited, trusted-site video compatibility injection for inline sizing and `playsinline` hints. It does not inject a replacement player or bypass third-party player restrictions.
- Added a download flow for WebView download events: user confirmation with hostname and filename, HTTPS-only validation, an allowlist for MP4, MP3/M4A, PDF, JPG/JPEG/PNG/WebP and ZIP extensions, app-private storage, progress, approximate transfer speed, cancellation, and completion/error feedback.
- Added automated download-policy checks for invalid URLs, insecure schemes, credentials, unsupported executable/unknown types, signed query strings, and filename sanitization.
- Updated Settings to describe the app’s actual permissions and security limits. No phone-state, camera, microphone, contacts, or broad storage permission was added.
- Fixed Android Back: it no longer traverses WebView history or exposes a back gesture/button. Back from any non-Home page returns to `/index.html`; only at Home does a double press show the exit confirmation. If the Home page is offline, the app root can still exit after the same double press.
- Preserved the live website as the content source, existing navigation, cache controls, Android rotation, and minimized-WebView lifecycle behavior.

## Security limits

This is defense-in-depth, **not antivirus software**. HTTPS and extension checks cannot prove that a file is benign, inspect its contents, prevent phishing, or protect against a compromised trusted website. ZIP archives are not unpacked or scanned. The app does not include a reputation service or malware-scanning backend. Keep Android and its WebView provider updated, use trusted sources, and do not open unexpected files.

The permission set remains limited to network access/state, notifications, and wake lock from the existing app configuration. Downloads use app-private storage, so broad/shared-storage permission is not needed.

## Not included or not verified

- No custom swipe brightness/volume controls, double-tap seeking, persistent media notification controls, or custom native video-player UI were added. Fullscreen playback and background audio/PiP depend on the website/player and Android behavior; these are not guaranteed by this WebView shell.
- Downloads are one-at-a-time in the current in-app UI; background recovery after the app process is terminated and a shared public Downloads-folder integration are not implemented.
- This update does not create or attach an APK/AAB, iOS/desktop/TV package, or signing credentials. The native Android package must be built through the project’s authorized Manus Dashboard workflow. The ZIP contains update notes only; it is not an installer.

## Validation performed

- `pnpm exec tsc --noEmit` — passed.
- Download policy tests — 4 passed, 0 failed.
- Expo public config resolution — passed.
- `expo export --platform android` — Android JavaScript bundle exported successfully.
- `git diff --check` — passed.

An Android handset/native interaction test was not performed in this environment, so transfer behavior and WebView security settings still need device testing before a public release.
