# GEOCENTRIX-LK Android companion — architecture and design

## Approved product direction
A native Expo/React Native Android shell around the live GEOCENTRIX-LK website, with the site in an embedded WebView and app-level navigation, drawer, About, and Settings. Use the confirmed Blueprint choices: black/royal-blue glass styling; in-app site browsing with loading and error states; all supplied site sections; drawer; supplied credits/social links; relevant Android permission status; cache/settings controls.

## Design system
- **Movement:** Dark sci-fi control-room / digital media hub, restrained rather than ornate.
- **Core principles:** (1) website-first viewing, (2) clear thumb-reachable navigation, (3) black surfaces with legible royal-blue focus, (4) transparent permission and external-link handling.
- **Color philosophy:** `#080808` is the deep, low-distraction canvas; `#0D1424` and translucent navy distinguish layered surfaces; `#245BFF` and electric blue carry action and identity; white and cool gray ensure contrast.
- **Layout paradigm:** Compact branded header, a horizontally navigable service strip, one continuous full-width viewing area, and a fixed thumb-zone control rail. Secondary pages use a drawer or stacked panels rather than dense grids.
- **Signature elements:** Thin blue edge glow around active glass surfaces; a crisp royal-blue progress/selection line; a circular brand seal adapted from the official website mark.
- **Interaction:** Taps provide immediate selected/loading states; horizontal service selection changes the embedded URL; drawer and account panels slide/fade; destructive cache clearing is confirmed. External navigation is confirmed before leaving the app.
- **Animation:** Short opacity/translation transitions (roughly 140–220 ms) for panels and selected states. Avoid continuous distracting motion; use reduced-motion/platform-friendly transitions where feasible.
- **Typography:** System sans-serif for legibility; brand header in bold uppercase with compact tracked labels; creator/version metadata in small muted type.
- **Brand essence:** A focused media and utility gateway for GEOCENTRIX-LK viewers. Personality: direct, modern, confident.
- **Brand voice:** Short and functional. Examples: “Your GEOCENTRIX hub.” “Choose a channel to continue.”
- **Wordmark/logo:** Reuse the authentic brand-logo asset served by the official website, framed by a minimal blue ring; do not redraw the brand mark.
- **Signature brand color:** Royal blue `#245BFF`.

## Technical architecture
- Preserve the fixed Expo Router + React Native + TypeScript + NativeWind starter and its API/Metro runtime declarations.
- `app/(tabs)/index.tsx` owns the small app-shell state machine: selected website section, drawer/account/settings/about panel, WebView loading/error/back state, and Android notification permission state.
- Keep SVG icon primitives and supplied section metadata in focused `components/geocentrix/` modules; use `react-native-svg`, already present in the starter.
- Use `react-native-webview` for native browsing. On web preview, render a browser iframe platform fallback; never pretend the iframe verifies native behavior.
- Allow same-site navigations under `geocentrix-lk.up.railway.app`; external top-level links open via the OS after an explicit confirmation. The official site remains authoritative for media and content.
- Android WebView policy uses HTTPS-only top-level navigation, confirms external HTTPS destinations, refuses unknown/insecure schemes, disables mixed content and local file access, disables automatic window opening, and limits multiple windows. Third-party content embedded inside trusted website pages may still be required for media and is not independently audited by this shell.
- A narrowly scoped early injection sets inline video sizing/playsinline hints on site-owned DOM video elements. It does not add a custom media-control surface or change third-party player capabilities.
- Android hardware Back closes app overlays first, returns non-Home content to `/index.html` without traversing WebView history, and requires a double press plus confirmation to exit at the Home document. WebView history gestures and the in-app history-back button are disabled.
- Native file-download events open a source and filename confirmation. Only HTTPS links with an allowlisted extension (MP4, MP3/M4A, PDF, common raster images, ZIP) proceed; the SDK download task stores to `Paths.document`, reports progress/rate and supports cancellation. There is no shared Downloads folder integration, background transfer recovery, or file-content scanner.
- Use Expo Notifications only for checking/requesting notification permission on explicit user action. Do not add microphone, storage, contacts, or unrelated permission prompts.
- The WebView cache command clears the embedded browser cache and history. It does not clear all app data, website server data, or the entire Android app storage.
- Security posture is layered risk reduction, not a malware guarantee: HTTPS checks, navigation restrictions and extension filtering cannot identify malicious content disguised as an allowed type or protect against a compromised trusted site.
- Keep screen styling local and tokenized around the provided black/blue palette. Keep host-only metadata/logo references as literal project-relative paths per the Mobile guide.
