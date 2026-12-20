# GEOCENTRIX-LK Android companion — requirements

## Product goal
Build a native Android companion for the existing public GEOCENTRIX-LK website, `https://geocentrix-lk.up.railway.app`, preserving the website as the source of its media and content. The app should feel branded rather than like an unmodified browser container.

## Experience
- Use a near-black foundation (`#080808`) with royal-blue accents, translucent/glass-inspired panels, SVG-drawn colored icons, and restrained motion.
- Show GEOCENTRIX-LK branding and a short creator/version line in the app shell.
- Present the site in an embedded browsing surface and provide easy navigation to Home (`/index.html`), Live TV (`/tv.html`), FM Radio (`/radio.html`), Movies & TV Shows (`/movies.html`), Teledrama (`/teledrama.html`), News (`/news.html`), Weather (`/weather.html`), and Store (`/appstore.html`).
- Keep secondary navigation and About/credits/social/partner details in a side drawer or dedicated in-app panel.
- Provide settings, including a website cache clear action and relevant Android notification permission status/action. Request notification permission only after an explicit user tap.
- Show graceful loading, retry, and offline/network-error states. Android hardware Back must not traverse prior WebView history: from a non-Home page it returns to the Home `/index.html` document; only there does a double Back press show the app-exit confirmation. Do not expose a WebView history-back gesture/button.
- External top-level links should open outside the app after confirmation; internal website resources remain embedded.
- Preserve the embedded browser while the app is backgrounded where Android lifecycle behavior permits; the website remains the authoritative live content source.
- Route WebView file-download events through explicit source/file confirmation. Accept only HTTPS links with a conservative allowlist of media, document, image, and ZIP extensions; show in-app transfer progress, approximate speed, completion/error state, and cancellation. Save downloads to app-private storage without broad storage permission.
- Harden the WebView by allowing only trusted-site top-level navigation in-app, confirming external HTTPS links, rejecting insecure/unknown schemes, blocking mixed content and local-file access, and limiting popup windows. A small trusted-site media compatibility injection may apply inline sizing only; it is not a security scanner.
- Explain that transport and filename/extension checks are defense-in-depth only, not antivirus or malware analysis. Do not promise complete protection against harmful content, phishing, compromised site content, or malicious files.

## Supplied About content
- Official site: https://geocentrix-lk.up.railway.app
- Telegram: https://t.me/geocentrix_lk
- Discord: https://discord.gg/F8ajDf9k86
- Owner: BIG BOSS; WhatsApp `@bb_geocentrix_owner`; Signal `@bb_geocentrix_owner.01`.
- Resources: IPTV-org, Radio Garden, TMDB, Archive.org, TVMaze, Jikan Anime, YouTube, PeerTube, Wikimedia Commons, NASA, NOAA Space Weather, OpenAlex Research Graph, Windy, Google, Zoom Earth, GitHub, Railway, F-Droid.
- AI helpers: ChatGPT, Claude, Grok, Manus, DeepSeek, Gemini, Lumo, Meta AI.
- Contributors/helpers: Local Lion Gaming, Story Mix LK, Flame Community, Flame Gaming.
- Social handles: TikTok, YouTube, Kick, Twitch, Threads `@bb_geocentrix_owner`; Instagram `@bb_geocentrix_owner_`.
- Partners: Flame Gaming, Story Mix LK, Local Lion Gaming, Saviya G, Devil Man, Pyro Streaming, Senuwa G.

## Android/platform boundaries
- This first delivery targets the initialized Expo/React Native Android companion. It does not create signed APK/AAB artifacts; those are built from the Manus Dashboard workflow.
- Do not claim one project produces iOS, Windows, Linux, Tizen, webOS, tvOS, Roku, or other platform packages. Each needs its own implementation/toolchain and signing/distribution setup.
- Do not request unrelated contacts, camera, microphone, phone-state, broad storage, or background permissions. Downloads use app-private storage. Web content/media policies and Android OS restrictions limit background playback, PiP, and downloading in an embedded web page; surface supported behavior honestly.
- Android/Chromium Safe Browsing may add platform-level protection but is not a substitute for a dedicated reputation or antivirus service. This app does not scan file contents.
- Fullscreen playback, custom volume/brightness gestures, double-tap seeking, persistent playback notifications, and background/PiP controls depend on the website/third-party player and native player integration; do not claim them unless verified and implemented.
- Keep the fixed Expo Mobile starter and its project identity, API/Metro ports, and managed infrastructure intact.
