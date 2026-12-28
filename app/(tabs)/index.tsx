import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Animated,
  Alert,
  AppState,
  BackHandler,
  Image,
  Linking,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Switch,
  StyleSheet,
  Text,
  TextInput,
  ToastAndroid,
  View,
  useWindowDimensions,
  Share,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import * as Notifications from "expo-notifications";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { DownloadTask, File, Paths } from "expo-file-system";
import * as ScreenOrientation from "expo-screen-orientation";
import * as Brightness from "expo-brightness";
import * as NavigationBar from "expo-navigation-bar";

import { AppIcon } from "@/components/geocentrix/app-icon";
import { SiteBrowser, type BrowserHandle, type SiteMessage } from "@/components/geocentrix/site-browser";
import { ExtraSettings } from "@/components/geocentrix/settings-extra";
import { gxPip } from "@/lib/gx-pip";
import { DEFAULT_SETTINGS, loadSettings, saveSettings, type GxSettings } from "@/lib/gx-settings";
import {
  clearPassword,
  clearSessionUnlock,
  hasPassword as checkHasPassword,
  isSessionUnlocked,
  markSessionUnlocked,
  setPassword,
  tryBiometricUnlock,
  verifyPassword,
} from "@/lib/app-lock";
import * as IntentLauncher from "expo-intent-launcher";
import {
  MEDIA_ACTION_STOP,
  MEDIA_ACTION_TOGGLE,
  clearMediaNotification,
  setupNotifications,
  showDownloadNotification,
  showMediaNotification,
} from "@/lib/notify";
import { inspectDownloadUrl } from "@/components/geocentrix/download-policy";
import {
  AI_HELPERS,
  APP_VERSION,
  CONTRIBUTORS,
  PARTNERS,
  RESOURCE_SYSTEMS,
  SITE_ORIGIN,
  SITE_SECTIONS,
  SOCIAL_LINKS,
  type IconName,
  type SectionId,
  type SiteSection,
} from "@/components/geocentrix/catalog";

const C = {
  bg: "#000000",
  panel: "#070B1C",
  panelRaised: "#0C1433",
  line: "#1F3FBF",
  blue: "#2F5BFF",
  blueSoft: "#6EA0FF",
  cyan: "#22E4FF",
  white: "#F4F7FF",
  muted: "#9AA7BF",
  dim: "#64718B",
  green: "#5CE3B0",
  red: "#FF667A",
};

type Panel = "about" | "settings" | "account" | null;
type PermissionState = "loading" | "granted" | "denied" | "undetermined" | "unavailable";
type OrientationMode = "auto" | "portrait" | "landscape";
type HistoryItem = { id: string; name: string; source: string; size: number; status: "complete" | "error" | "cancelled"; at: number };
type DownloadInfo = { name: string; source: string; bytes: number; total: number; speed: number; status: "downloading" | "complete" | "error" | "cancelled"; error?: string };

const currentSection = (id: SectionId) => SITE_SECTIONS.find((item) => item.id === id) ?? SITE_SECTIONS[0];
const sectionUrl = (section: SiteSection) => `${SITE_ORIGIN}${section.path}`;

export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const browserRef = useRef<BrowserHandle>(null);
  const [selectedId, setSelectedId] = useState<SectionId>("home");
  const [panel, setPanel] = useState<Panel>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [browserLoading, setBrowserLoading] = useState(true);
  const [browserError, setBrowserError] = useState(false);
  const [canGoBack, setCanGoBack] = useState(false);
  const [progress, setProgress] = useState(0);
  const [reloadToken, setReloadToken] = useState(0);
  const [permissionState, setPermissionState] = useState<PermissionState>("loading");
  const [cacheCleared, setCacheCleared] = useState(false);
  const [splashVisible, setSplashVisible] = useState(true);
  const [downloadInfo, setDownloadInfo] = useState<DownloadInfo | null>(null);
  const [downloadVisible, setDownloadVisible] = useState(false);
  const [orientationMode, setOrientationMode] = useState<OrientationMode>("auto");
  const [settings, setSettings] = useState<GxSettings>(DEFAULT_SETTINGS);
  const [settingsReady, setSettingsReady] = useState(false);
  const [immersive, setImmersive] = useState(false);
  const [pipMode, setPipMode] = useState(false);
  const [toolsOpen, setToolsOpen] = useState(false);
  const pageUrl = useRef("https://geocentrix-lk.up.railway.app/");
  const [siteTheme, setSiteTheme] = useState<string | null>(null);
  const [accountItems, setAccountItems] = useState<{ k: string; v: string }[] | null>(null);
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [locked, setLocked] = useState(false);
  const [lockReady, setLockReady] = useState(false);
  const [passwordExists, setPasswordExists] = useState(false);
  const [lockInput, setLockInput] = useState("");
  const [lockError, setLockError] = useState("");
  const [setupPassVisible, setSetupPassVisible] = useState(false);
  const [setupPass1, setSetupPass1] = useState("");
  const [setupPass2, setSetupPass2] = useState("");
  const fsOrientation = useRef<"sensor" | "landscape" | "portrait">("sensor");
  const orientationModeRef = useRef<OrientationMode>("auto");
  const immersiveRef = useRef(false);
  const downloadTaskRef = useRef<DownloadTask | null>(null);
  const downloadSpeedRef = useRef({ at: 0, bytes: 0 });
  const lastBackPress = useRef(0);
  const lastQuickPress = useRef(0);
  const mediaPlayingRef = useRef(false);
  const splashScale = useRef(new Animated.Value(1)).current;
  const progressAnim = useRef(new Animated.Value(0)).current;
  const progressGlow = useRef(new Animated.Value(0.4)).current;
  const titleFade = useRef(new Animated.Value(0)).current;
  const notifIdRef = useRef<string | null>(null);

  const section = useMemo(() => currentSection(selectedId), [selectedId]);
  const address = sectionUrl(section);

  const applyOrientationMode = useCallback(async (mode: OrientationMode, persist = true) => {
    setOrientationMode(mode);
    if (persist) void AsyncStorage.setItem("geocentrix.orientation.v1", mode).catch(() => {});
    if (Platform.OS === "web") return;
    try {
      const lock = mode === "landscape"
        ? ScreenOrientation.OrientationLock.LANDSCAPE
        : mode === "portrait"
          ? ScreenOrientation.OrientationLock.PORTRAIT_UP
          : ScreenOrientation.OrientationLock.ALL;
      await ScreenOrientation.lockAsync(lock);
    } catch {
      Alert.alert("Orientation unavailable", "This device or system policy did not allow the selected orientation.");
    }
  }, []);

  const updateSettings = useCallback((patch: Partial<GxSettings>) => {
    setSettings((prior) => {
      const next = { ...prior, ...patch };
      void saveSettings(next);
      browserRef.current?.applySettings(next);
      if (patch.mediaNotification === false) void clearMediaNotification();
      return next;
    });
  }, []);

  const cycleOrientation = useCallback(() => {
    const next: OrientationMode = orientationMode === "auto" ? "landscape" : orientationMode === "landscape" ? "portrait" : "auto";
    void applyOrientationMode(next);
  }, [applyOrientationMode, orientationMode]);

  useEffect(() => {
    let alive = true;
    void (async () => {
      const [loaded, storedOrientation, storedHistory] = await Promise.all([
        loadSettings(),
        AsyncStorage.getItem("geocentrix.orientation.v1").catch(() => null),
        AsyncStorage.getItem("geocentrix.downloads.v6").catch(() => null),
      ]);
      if (!alive) return;
      setSettings(loaded);
      setSettingsReady(true);
      try { if (storedHistory) setHistory(JSON.parse(storedHistory) as HistoryItem[]); } catch { /* ignore */ }
      const mode: OrientationMode = storedOrientation === "portrait" || storedOrientation === "landscape" ? storedOrientation : "auto";
      setOrientationMode(mode);
      orientationModeRef.current = mode;
      void applyOrientationMode(mode, false);
      void setupNotifications();
      // App lock: require unlock when enabled + password set and session not unlocked
      try {
        const exists = await checkHasPassword();
        setPasswordExists(exists);
        if (loaded.appLockEnabled && exists) {
          const sessionOk = await isSessionUnlocked();
          setLocked(!sessionOk);
        } else {
          setLocked(false);
        }
      } catch {
        setLocked(false);
      } finally {
        setLockReady(true);
      }
    })();
    return () => { alive = false; };
  }, [applyOrientationMode]);

  useEffect(() => { orientationModeRef.current = orientationMode; }, [orientationMode]);
  useEffect(() => { immersiveRef.current = immersive; }, [immersive]);

  // Push every settings change into the page (live, no reload).
  useEffect(() => { if (settingsReady) browserRef.current?.applySettings(settings); }, [settings, settingsReady]);

  // Tell the page when the app is minimised so it can keep playing / enter PiP (no reload on return).
  // Also re-lock when device lock protection is on.
  useEffect(() => {
    const sub = AppState.addEventListener("change", (state) => {
      const bg = state !== "active";
      browserRef.current?.setBackground(bg);
      if (bg && settings.deviceLockProtection && settings.appLockEnabled && passwordExists) {
        void clearSessionUnlock();
        setLocked(true);
        setLockInput("");
        setLockError("");
      }
    });
    return () => sub.remove();
  }, [settings.deviceLockProtection, settings.appLockEnabled, passwordExists]);

  // Auto-try biometric when lock screen appears (no button click needed)
  useEffect(() => {
    if (!lockReady || !locked || !settings.biometricUnlock || !settings.appLockEnabled) return;
    let cancelled = false;
    const t = setTimeout(() => {
      if (cancelled) return;
      void (async () => {
        const result = await tryBiometricUnlock();
        if (cancelled) return;
        if (result.ok) {
          await markSessionUnlocked();
          setLocked(false);
          setLockError("");
        }
      })();
    }, 350);
    return () => { cancelled = true; clearTimeout(t); };
  }, [lockReady, locked, settings.biometricUnlock, settings.appLockEnabled]);

  // Smooth progress + glow outline animation
  useEffect(() => {
    Animated.timing(progressAnim, {
      toValue: Math.max(0.08, Math.min(1, progress || 0)),
      duration: 480,
      useNativeDriver: false,
    }).start();
  }, [progress, progressAnim]);

  useEffect(() => {
    if (!browserLoading) {
      progressGlow.setValue(0.4);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(progressGlow, { toValue: 1, duration: 900, useNativeDriver: false }),
        Animated.timing(progressGlow, { toValue: 0.35, duration: 900, useNativeDriver: false }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [browserLoading, progressGlow]);

  // Title fade-in on section change / load
  useEffect(() => {
    titleFade.setValue(0);
    Animated.timing(titleFade, { toValue: 1, duration: 620, useNativeDriver: true }).start();
  }, [selectedId, browserLoading, titleFade]);

  // Play/Pause button inside the Android PiP window -> page
  useEffect(() => {
    const sub = gxPip?.addListener("onToggle", () => browserRef.current?.mediaCommand("toggle"));
    return () => sub?.remove();
  }, []);

  // PiP opened / restored / closed
  useEffect(() => {
    const sub = gxPip?.addListener("onMode", ({ active, closed }) => {
      setPipMode(active);
      browserRef.current?.mediaCommand(active ? "pipOn" : "pipOff");
      if (closed) browserRef.current?.mediaCommand("pause");
    });
    return () => sub?.remove();
  }, []);

  // Player notification buttons -> page
  useEffect(() => {
    if (Platform.OS !== "android") return;
    const sub = Notifications.addNotificationResponseReceivedListener((response) => {
      if (response.actionIdentifier === MEDIA_ACTION_TOGGLE) browserRef.current?.mediaCommand("toggle");
      else if (response.actionIdentifier === MEDIA_ACTION_STOP) {
        browserRef.current?.mediaCommand("stop");
        void clearMediaNotification();
      }
    });
    return () => sub.remove();
  }, []);

  useEffect(() => {
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let pulse: Animated.CompositeAnimation | undefined;
    const beginSplash = async () => {
      let hasOpenedBefore = false;
      try {
        hasOpenedBefore = (await AsyncStorage.getItem("geocentrix.splash.seen.v1")) === "yes";
      } catch {
        // If local preferences are unavailable, use the first-launch duration.
      }
      if (cancelled) return;
      pulse = Animated.loop(Animated.sequence([
        Animated.timing(splashScale, { toValue: 1.045, duration: 900, useNativeDriver: true }),
        Animated.timing(splashScale, { toValue: 1, duration: 900, useNativeDriver: true }),
      ]));
      pulse.start();
      timer = setTimeout(() => {
        void (async () => {
          try { await AsyncStorage.setItem("geocentrix.splash.seen.v1", "yes"); } catch { /* Continue without persistence. */ }
          if (!cancelled) setSplashVisible(false);
        })();
      }, hasOpenedBefore ? 2000 : 5000);
    };
    void beginSplash();
    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
      pulse?.stop();
    };
  }, [splashScale]);

  const setSystemBars = useCallback(async (hidden: boolean) => {
    if (Platform.OS !== "android") return;
    try { await NavigationBar.setVisibilityAsync(hidden ? "hidden" : "visible"); } catch { /* optional */ }
  }, []);

  const enterFullscreen = useCallback(async () => {
    setImmersive(true);
    fsOrientation.current = "sensor";
    void setSystemBars(true);
    if (Platform.OS === "web") return;
    try {
      await ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.ALL); // sensor auto-rotate
      const current = await Brightness.getBrightnessAsync();
      browserRef.current?.setBrightnessValue(current);
    } catch { /* optional */ }
  }, [setSystemBars]);

  const leaveFullscreen = useCallback(async () => {
    setImmersive(false);
    void setSystemBars(false);
    if (Platform.OS === "web") return;
    try {
      await Brightness.restoreSystemBrightnessAsync();
      await applyOrientationMode(orientationModeRef.current, false);
    } catch { /* optional */ }
  }, [applyOrientationMode, setSystemBars]);

  const rotateFullscreen = useCallback(async () => {
    const next = fsOrientation.current === "sensor" ? "landscape" : fsOrientation.current === "landscape" ? "portrait" : "sensor";
    fsOrientation.current = next;
    try {
      await ScreenOrientation.lockAsync(
        next === "landscape" ? ScreenOrientation.OrientationLock.LANDSCAPE
          : next === "portrait" ? ScreenOrientation.OrientationLock.PORTRAIT_UP
            : ScreenOrientation.OrientationLock.ALL,
      );
      if (Platform.OS === "android") ToastAndroid.show(next === "sensor" ? "Auto-rotate (sensor)" : next === "landscape" ? "Landscape" : "Portrait", ToastAndroid.SHORT);
    } catch { /* optional */ }
  }, []);

  const onSiteMessage = useCallback((message: SiteMessage) => {
    switch (message.type) {
      case "fs":
        if (message.on) void enterFullscreen(); else void leaveFullscreen();
        break;
      case "rotate":
        void rotateFullscreen();
        break;
      case "brightness":
        if (Platform.OS !== "web") void Brightness.setBrightnessAsync(Math.max(0.02, Math.min(1, message.value))).catch(() => {});
        break;
      case "deviceVolume": {
        // HTML page cannot change system volume; surface a short hint. Volume keys still work.
        if (Platform.OS === "android" && message.delta) {
          ToastAndroid.show(message.delta > 0 ? "Volume +" : "Volume −", ToastAndroid.SHORT);
        }
        break;
      }
      case "pip":
        // WebView PiP request fallback — best-effort toast; system PiP may still open from injection
        void (async () => {
          if (await gxPip?.enter().catch(() => false)) return;
          if (Platform.OS === "android") ToastAndroid.show("Turn on picture-in-picture for this app in Android settings", ToastAndroid.LONG);
        })();
        break;
      case "media":
        mediaPlayingRef.current = message.playing;
        // Auto PiP only while a real video is playing; audio stays in the notification
        void gxPip?.setAuto(Boolean(settings.autoPip && message.playing && (message as { video?: boolean }).video));
        if (message.ended) { void clearMediaNotification(); break; }
        if (settings.mediaNotification && permissionState === "granted") {
          void showMediaNotification(message.title ?? "", message.playing, message.current, message.duration);
        }
        break;
      case "theme":
        if (settings.themeSync) setSiteTheme(message.color);
        break;
      case "account":
        setAccountItems(message.items);
        break;
      case "exportData":
        try {
          const payload = JSON.stringify(message.payload ?? {});
          void AsyncStorage.setItem("geocentrix.export.backup.v1", payload);
          Alert.alert("Export saved", "Non-secret website data was copied into the app's private local backup (not encrypted).");
        } catch {
          Alert.alert("Export failed", "Could not save the export on this device.");
        }
        break;
      case "importData":
        Alert.alert(message.ok ? "Import complete" : "Import failed", message.ok ? "Local website values were restored." : "The backup could not be applied.");
        break;
    }
  }, [enterFullscreen, leaveFullscreen, rotateFullscreen, permissionState, settings.mediaNotification, settings.themeSync]);

  const selectSection = useCallback((item: SiteSection) => {
    setPanel(null);
    setDrawerOpen(false);
    setSelectedId(item.id);
    setBrowserError(false);
    setBrowserLoading(true);
    setProgress(0);
  }, []);

  const readNotificationPermission = useCallback(async () => {
    if (Platform.OS !== "android") {
      setPermissionState("unavailable");
      return;
    }
    try {
      const response = await Notifications.getPermissionsAsync();
      setPermissionState(response.granted ? "granted" : response.canAskAgain ? "undetermined" : "denied");
    } catch {
      setPermissionState("unavailable");
    }
  }, []);

  useEffect(() => {
    if (panel === "settings") void readNotificationPermission();
  }, [panel, readNotificationPermission]);

  useEffect(() => { void readNotificationPermission(); }, [readNotificationPermission]);

  // Account panel: ask the page for local (non-secret) profile values
  useEffect(() => {
    if (panel === "account") { setAccountItems(null); browserRef.current?.requestAccount(); }
  }, [panel]);

  const openExternal = useCallback(async (url: string) => {
    let parsed: URL;
    try { parsed = new URL(url); } catch { return; }
    if (parsed.protocol !== "https:" || parsed.username || parsed.password) return;
    if (Platform.OS === "web") {
      const confirmed = typeof window !== "undefined" && window.confirm(`Open this link outside GEOCENTRIX-LK?\n\n${url}`);
      if (!confirmed) return;
      try {
        await Linking.openURL(url);
      } catch {
        // The operating system may not have a handler for the requested URL scheme.
      }
      return;
    }
    Alert.alert("Open external link?", url, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Open",
        onPress: () => {
          void Linking.openURL(url).catch(() => Alert.alert("Unable to open link", "No compatible app was found for this address."));
        },
      },
    ]);
  }, []);

  const shouldStartLoad = useCallback((request: { url: string }) => {
    const url = request.url;
    try {
      const parsed = new URL(url);
      const host = parsed.hostname.toLowerCase();
      // Official GEOCENTRIX-LK hosts stay inside the WebView
      const official =
        host === "geocentrix-lk.up.railway.app" ||
        host === "geocentrix.lk" ||
        host.endsWith(".geocentrix.lk") ||
        host === "www.geocentrix.lk";
      if (parsed.protocol === "https:" && official && parsed.port === "" && !parsed.username && !parsed.password) {
        return true;
      }
      // App / deep links for official package — open via Android intent when possible
      if (parsed.protocol === "geocentrixlk:" || parsed.protocol === "intent:") {
        void Linking.openURL(url).catch(() => {});
        return false;
      }
      if (parsed.protocol !== "https:") return false;
    } catch {
      if (url === "about:blank") return true;
    }
    void openExternal(url);
    return false;
  }, [openExternal]);

  const onBrowserNavigation = useCallback((state: { canGoBack: boolean; loading: boolean; url?: string }) => {
    // Query and hash are dropped so shared links never carry tokens
    if (state.url?.startsWith("https://")) pageUrl.current = state.url.split(/[?#]/)[0];
    setCanGoBack(state.canGoBack);
    setBrowserLoading(state.loading);
    if (state.loading) setProgress((prior) => prior || 0.08);
    else setProgress(0);
  }, []);

  const updateDownloadNotification = useCallback(async (info: DownloadInfo) => {
    if (!settings.downloadNotification || permissionState !== "granted") return;
    await showDownloadNotification(info);
  }, [permissionState, settings.downloadNotification]);

  const pushHistory = useCallback((item: HistoryItem) => {
    setHistory((prior) => {
      let next = [item, ...prior.filter((h) => h.id !== item.id)].slice(0, 40);
      const limitMb = settings.cacheLimitMb || 0;
      if (limitMb > 0) {
        const limitBytes = limitMb * 1048576;
        let total = next.reduce((s, h) => s + (h.size || 0), 0);
        while (total > limitBytes && next.length > 1) {
          const dropped = next.pop();
          total -= dropped?.size || 0;
        }
        if (total > limitBytes) {
          // Still over: clear website cache as well
          try {
            browserRef.current?.clearCache();
          } catch { /* ignore */ }
        }
      }
      void AsyncStorage.setItem("geocentrix.downloads.v6", JSON.stringify(next)).catch(() => {});
      return next;
    });
  }, [settings.cacheLimitMb]);

  const startDownload = useCallback(async (url: string) => {
    const checked = inspectDownloadUrl(url);
    if (!checked.allowed) {
      const message = checked.reason === "https-required"
        ? "Only secure HTTPS download links are accepted."
        : checked.reason === "invalid-url"
          ? "The download address is invalid."
          : "For safety, this manager accepts only MP4, MP3/M4A, PDF, JPG/PNG/WebP and ZIP files. Executables and unknown file types are blocked.";
      Alert.alert("Download blocked", message);
      return;
    }
    const { hostname, filename: safeName, installer } = checked;
    const begin = async () => {
      const destination = new File(Paths.document, `${Date.now()}-${safeName}`);
      const initial: DownloadInfo = { name: safeName, source: hostname, bytes: 0, total: -1, speed: 0, status: "downloading" };
      setDownloadInfo(initial);
      setDownloadVisible(true);
      void updateDownloadNotification(initial);
      downloadSpeedRef.current = { at: Date.now(), bytes: 0 };
      let lastNotifAt = 0;
      const task = new DownloadTask(checked.url, destination, {
        onProgress: ({ bytesWritten, totalBytes }) => {
          const now = Date.now();
          const prior = downloadSpeedRef.current;
          const elapsed = Math.max(1, now - prior.at) / 1000;
          const speed = Math.max(0, (bytesWritten - prior.bytes) / elapsed);
          downloadSpeedRef.current = { at: now, bytes: bytesWritten };
          const next: DownloadInfo = {
            name: safeName,
            source: hostname,
            bytes: bytesWritten,
            total: totalBytes,
            speed,
            status: "downloading",
          };
          setDownloadInfo(next);
          // Throttle notification updates (~1.5s) to reduce OS load
          if (now - lastNotifAt > 1500) {
            lastNotifAt = now;
            void updateDownloadNotification(next);
          }
        },
      });
      downloadTaskRef.current = task;
      try {
        const result = await task.downloadAsync();
        if (result) {
          const done: DownloadInfo = {
            name: safeName,
            source: hostname,
            bytes: result.size ?? 0,
            total: result.size ?? 0,
            speed: 0,
            status: "complete",
          };
          setDownloadInfo(done);
          void updateDownloadNotification(done);
          pushHistory({ id: String(Date.now()), name: safeName, source: hostname, size: result.size ?? 0, status: "complete", at: Date.now() });
        }
      } catch (error) {
        const cancelled = task.state === "cancelled";
        const failed: DownloadInfo = {
          name: safeName,
          source: hostname,
          bytes: 0,
          total: -1,
          speed: 0,
          status: cancelled ? "cancelled" : "error",
          error: cancelled ? undefined : (error instanceof Error ? error.message : "The transfer failed."),
        };
        setDownloadInfo(failed);
        void updateDownloadNotification(failed);
        pushHistory({ id: String(Date.now()), name: safeName, source: hostname, size: 0, status: cancelled ? "cancelled" : "error", at: Date.now() });
      } finally {
        task.release();
        if (downloadTaskRef.current === task) downloadTaskRef.current = null;
      }
    };
    Alert.alert(installer ? "Download this installer?" : "Download this file?", `Source: ${hostname}\nFile: ${safeName}\n\n${installer ? "This is an Android installer (.apk). Only install apps from sources you trust.\n\n" : ""}Files are saved in the app's private storage. Check downloaded files before opening them.`, [
      { text: "Cancel", style: "cancel" },
      { text: "Download", onPress: () => { void begin(); } },
    ]);
  }, [updateDownloadNotification, pushHistory]);

  const cancelDownload = useCallback(() => {
    downloadTaskRef.current?.cancel();
  }, []);

  const reloadBrowser = useCallback(() => {
    setBrowserError(false);
    setBrowserLoading(true);
    setProgress(0.08);
    if (Platform.OS === "web") {
      setReloadToken((token) => token + 1);
    } else {
      browserRef.current?.reload();
    }
  }, []);

  const closePanel = useCallback(() => {
    setPanel(null);
    setDrawerOpen(false);
  }, []);

  useEffect(() => {
    if (Platform.OS === "web") return;
    const listener = BackHandler.addEventListener("hardwareBackPress", () => {
      // Full-screen player: back leaves full screen first
      if (immersiveRef.current) {
        browserRef.current?.exitFullscreen();
        return true;
      }
      // Two quick presses anywhere -> exit dialog
      const quick = Date.now() - lastQuickPress.current < 400;
      lastQuickPress.current = Date.now();
      if (quick) {
        Alert.alert("Exit GEOCENTRIX-LK?", "Close the app?", [
          { text: "Cancel", style: "cancel" },
          { text: "Exit", style: "destructive", onPress: () => { browserRef.current?.clearCache(); BackHandler.exitApp(); } },
        ]);
        return true;
      }
      // Close overlays first
      if (drawerOpen || panel) {
        lastBackPress.current = 0;
        closePanel();
        return true;
      }
      // If WebView has previous pages, go back in history
      if (canGoBack) {
        browserRef.current?.goBack();
        lastBackPress.current = 0;
        return true;
      }
      // Not on home section → jump to home (index) without exit dialog
      if (selectedId !== "home") {
        setSelectedId("home");
        setBrowserError(false);
        setBrowserLoading(true);
        setProgress(0);
        lastBackPress.current = 0;
        return true;
      }
      // At home / no previous pages: require double-press within 2s, then confirm exit
      const now = Date.now();
      if (now - lastBackPress.current > 2000) {
        lastBackPress.current = now;
        if (Platform.OS === "android") ToastAndroid.show("Press back again to exit", ToastAndroid.SHORT);
        return true;
      }
      Alert.alert("Exit GEOCENTRIX-LK?", "Close the app? Cache will be cleared on exit.", [
        { text: "Cancel", style: "cancel", onPress: () => { lastBackPress.current = 0; } },
        {
          text: "Exit",
          style: "destructive",
          onPress: () => {
            try {
              browserRef.current?.clearCache();
              browserRef.current?.clearHistory();
            } catch { /* ignore */ }
            BackHandler.exitApp();
          },
        },
      ]);
      lastBackPress.current = 0;
      return true;
    });
    return () => listener.remove();
  }, [canGoBack, closePanel, drawerOpen, panel, selectedId]);

  const requestNotifications = async () => {
    if (Platform.OS !== "android") return;
    try {
      const response = await Notifications.requestPermissionsAsync();
      setPermissionState(response.granted ? "granted" : response.canAskAgain ? "undetermined" : "denied");
    } catch {
      setPermissionState("unavailable");
    }
  };

  const clearWebsiteCache = () => {
    const performClear = () => {
      if (Platform.OS !== "web") {
        browserRef.current?.clearCache();
        browserRef.current?.clearHistory();
        setCacheCleared(true);
        setBrowserError(false);
        browserRef.current?.reload();
      } else {
        setCacheCleared(true);
        reloadBrowser();
      }
    };
    if (Platform.OS === "web") {
      if (typeof window !== "undefined" && window.confirm("Clear the embedded website cache and browsing history?")) performClear();
      return;
    }
    Alert.alert("Clear website data?", "This clears the embedded website cache and navigation history. It does not erase your whole app or website account data.", [
      { text: "Cancel", style: "cancel" },
      { text: "Clear", style: "destructive", onPress: performClear },
    ]);
  };

  const closeApp = () => {
    setBrowserError(false);
    if (Platform.OS === "android") BackHandler.exitApp();
  };

  const permissionLabel = permissionState === "loading"
    ? "Checking status"
    : permissionState === "granted"
      ? "Allowed"
      : permissionState === "denied"
        ? "Blocked"
        : permissionState === "unavailable"
          ? "Unavailable"
          : "Not requested";

  const bottomInset = Platform.OS === "web" ? 8 : Math.max(insets.bottom, 4);

  const themeBg = settings.themeSync && siteTheme ? siteTheme : C.bg;

  const unlockWithPassword = async () => {
    const ok = await verifyPassword(lockInput);
    if (!ok) {
      setLockError("Incorrect password. After 5 tries, wait 30 seconds.");
      return;
    }
    await markSessionUnlocked();
    setLocked(false);
    setLockInput("");
    setLockError("");
  };

  const unlockWithBiometric = async () => {
    if (!settings.biometricUnlock) {
      setLockError("Biometric unlock is disabled in settings.");
      return;
    }
    const result = await tryBiometricUnlock();
    if (result.ok) {
      await markSessionUnlocked();
      setLocked(false);
      setLockError("");
      return;
    }
    setLockError(result.message || "Biometric unlock failed. Use password.");
  };

  const saveNewPassword = async () => {
    if (setupPass1.length < 4) {
      Alert.alert("Too short", "Use at least 4 characters.");
      return;
    }
    if (setupPass1 !== setupPass2) {
      Alert.alert("Mismatch", "Passwords do not match.");
      return;
    }
    try {
      await setPassword(setupPass1);
      setPasswordExists(true);
      updateSettings({ appLockEnabled: true });
      await markSessionUnlocked();
      setSetupPassVisible(false);
      setSetupPass1("");
      setSetupPass2("");
      Alert.alert("Lock enabled", "Password lock is active. Biometric works when enrolled on this device.");
    } catch (e: any) {
      Alert.alert("Could not set password", e?.message || "Unknown error");
    }
  };


  return (
      <SafeAreaView style={[styles.screen, { backgroundColor: themeBg }]} edges={immersive ? [] : ["top", "left", "right"]}>
      <StatusBar style="light" hidden={immersive} />
      <Modal visible={toolsOpen} transparent animationType="slide" onRequestClose={() => setToolsOpen(false)}>
        <Pressable style={{ flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(0,0,0,0.6)" }} onPress={() => setToolsOpen(false)}>
          <View style={{ padding: 16, paddingBottom: 32, gap: 8, backgroundColor: "rgba(7,11,28,0.96)", borderTopWidth: 1, borderColor: C.blue, borderTopLeftRadius: 20, borderTopRightRadius: 20 }}>
            {([
              ["↻  Reload page", () => browserRef.current?.reload()],
              ["⌂  Home", () => setSelectedId("home")],
              ["⇪  Share page", () => void Share.share({ message: pageUrl.current })],
              ["⬇  Downloads", () => setDownloadVisible(true)],
              ["↻  Cycle orientation", () => cycleOrientation()],
              ["🗑  Clear site cache", () => clearWebsiteCache()],
              ["👤  Account", () => setPanel("account")],
              ["ℹ  About & credits", () => setPanel("about")],
              ["⚙  App settings", () => setPanel("settings")],
            ] as [string, () => void][]).map(([label, run]) => (
              <Pressable key={label} onPress={() => { setToolsOpen(false); run(); }} style={({ pressed }) => ({ padding: 14, borderRadius: 14, borderWidth: 1.5, borderColor: pressed ? C.cyan : C.line, backgroundColor: pressed ? "rgba(47,91,255,0.35)" : C.panelRaised, shadowColor: C.blue, shadowOpacity: 0.35, shadowRadius: 8, elevation: 4 })}>
                <Text style={{ color: C.white, fontSize: 15, fontWeight: "600", letterSpacing: 0.3 }}>{label}</Text>
              </Pressable>
            ))}
          </View>
        </Pressable>
      </Modal>
      {immersive || pipMode ? null : <View style={[styles.header, { paddingTop: Platform.OS === "web" ? 10 : 2 }]}>
        <View style={styles.brandRow}>
          {canGoBack ? (
            <Pressable accessibilityLabel="Go back" onPress={() => browserRef.current?.goBack()} style={({ pressed }) => [styles.accountButton, { marginRight: 6 }, pressed && { transform: [{ scale: 0.88 }] }]}>
              <Text style={{ color: C.cyan, fontSize: 24, lineHeight: 26 }}>‹</Text>
            </Pressable>
          ) : null}
          <Image source={require("@/assets/images/icon.png")} style={styles.brandLogo} resizeMode="cover" />
          <View style={styles.brandCopy}>
            <Animated.Text style={[styles.brandTitle, { opacity: titleFade }]}>GEOCENTRIX-LK</Animated.Text>
            <Animated.Text style={[styles.brandCreator, { opacity: titleFade }]}>CREATED BY BIG BOSS</Animated.Text>
            <Animated.Text style={[styles.brandVersion, { opacity: titleFade }]}>VERSION {APP_VERSION}</Animated.Text>
          </View>
          <Pressable accessibilityLabel="Open tools" onPress={() => setToolsOpen(true)} style={({ pressed }) => [styles.accountButton, { marginRight: 6 }, pressed && { transform: [{ scale: 0.88 }] }]}>
            <Text style={{ color: C.cyan, fontSize: 20 }}>⋮</Text>
          </Pressable>
          <Pressable accessibilityLabel="Open navigation menu" onPress={() => setDrawerOpen(true)} style={[styles.accountButton, { marginRight: 6 }]}>
            <AppIcon name="menu" size={19} color={C.white} />
          </Pressable>
          <Pressable accessibilityLabel="Open account information" onPress={() => setPanel("account")} style={styles.accountButton}>
            <AppIcon name="user" size={19} color={C.cyan} />
          </Pressable>
        </View>
      </View>}

      <View style={[styles.content, immersive && { paddingHorizontal: 0, paddingTop: 0 }]}>
        {immersive ? null : <View style={styles.sectionHeading}>
          <View>
            <Text style={styles.pageTitle}>{section.label}</Text>
          </View>
          <Pressable accessibilityLabel="Refresh website" onPress={reloadBrowser} style={styles.refreshButton}>
            <AppIcon name="refresh" size={18} color={C.blueSoft} />
          </Pressable>
        </View>}

        {immersive ? null : <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.sectionScroller}
          contentContainerStyle={styles.sectionStrip}
        >
          {SITE_SECTIONS.map((item) => {
            const active = item.id === selectedId;
            return (
              <Pressable
                key={item.id}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                onPress={() => selectSection(item)}
                style={[styles.sectionChip, active && styles.sectionChipActive]}
              >
                <AppIcon name={item.icon} size={15} color={active ? C.white : C.blueSoft} />
                <Text style={[styles.sectionChipText, active && styles.sectionChipTextActive]}>{item.shortLabel}</Text>
              </Pressable>
            );
          })}
        </ScrollView>}

        <View style={[styles.browserCard, immersive ? styles.browserCardFull : { maxWidth: Math.min(width, 900) }]}>
          {immersive ? null : <View style={styles.browserTopbar}>
            <View style={styles.secureMark}><AppIcon name="shield" size={14} color={C.green} /></View>
            <View style={styles.addressSpacer} />
          </View>}
          <View style={styles.browserViewport}>
            <SiteBrowser
              ref={browserRef}
              key={`${address}-${reloadToken}`}
              uri={address}
              onShouldStartLoad={shouldStartLoad}
              onFileDownload={(url) => { void startDownload(url); }}
              onNavigationStateChange={onBrowserNavigation}
              onLoadStart={() => { setBrowserLoading(true); setBrowserError(false); }}
              onLoadEnd={() => { setBrowserLoading(false); setProgress(0); }}
              onError={() => { setBrowserLoading(false); setBrowserError(true); }}
              onHttpError={(statusCode) => {
                if (statusCode >= 500) { setBrowserLoading(false); setBrowserError(true); }
              }}
              onProgress={setProgress}
              onSiteMessage={onSiteMessage}
              settings={settings}
            />
            {browserLoading && !browserError ? (
              <View pointerEvents="none" style={styles.loadingOverlay}>
                <View style={styles.loadingGlow}>
                  <Image source={require("@/assets/images/icon.png")} style={styles.loadingLogo} resizeMode="cover" />
                </View>
                <ActivityIndicator color={C.cyan} size="small" />
                <Animated.Text style={[styles.loadingTitle, { opacity: titleFade }]}>Connecting to GEOCENTRIX-LK</Animated.Text>
                <Animated.Text style={[styles.loadingSubtitle, { opacity: titleFade }]}>Loading {section.label}</Animated.Text>
                <Animated.View style={[
                  styles.progressTrack,
                  {
                    borderColor: progressGlow.interpolate({
                      inputRange: [0.35, 1],
                      outputRange: ["rgba(47,91,255,0.35)", "rgba(34,228,255,0.95)"],
                    }),
                    shadowOpacity: progressGlow.interpolate({ inputRange: [0.35, 1], outputRange: [0.25, 0.85] }),
                  },
                ]}>
                  <Animated.View style={[styles.progressBar, {
                    width: progressAnim.interpolate({ inputRange: [0, 1], outputRange: ["8%", "100%"] }),
                  }]} />
                </Animated.View>
              </View>
            ) : null}
            {browserError ? (
              <View style={styles.errorOverlay}>
                <View style={styles.errorIcon}><AppIcon name="globe" size={24} color={C.cyan} /></View>
                <Text style={styles.errorTitle}>Connection interrupted</Text>
                <Text style={styles.errorMessage}>GEOCENTRIX-LK could not load this page. Check your connection and try again.</Text>
                <View style={styles.errorActions}>
                  <Pressable onPress={reloadBrowser} style={styles.retryButton}>
                    <AppIcon name="refresh" size={16} color={C.white} />
                    <Text style={styles.retryText}>Try again</Text>
                  </Pressable>
                  {Platform.OS === "android" ? (
                    <Pressable onPress={closeApp} style={styles.closeAppButton}>
                      <AppIcon name="close" size={15} color={C.muted} />
                      <Text style={styles.closeAppText}>Close app</Text>
                    </Pressable>
                  ) : null}
                </View>
              </View>
            ) : null}
          </View>
        </View>
      </View>

      {immersive ? null : <View style={[styles.bottomBar, { paddingBottom: bottomInset }]}>
        <BottomItem label="Home" icon="home" active={selectedId === "home" && panel === null} onPress={() => selectSection(currentSection("home"))} />
        <BottomItem label="Live TV" icon="tv" active={selectedId === "tv" && panel === null} onPress={() => selectSection(currentSection("tv"))} />
        <BottomItem label="Radio" icon="radio" active={selectedId === "radio" && panel === null} onPress={() => selectSection(currentSection("radio"))} />
        <BottomItem label="Explore" icon="spark" active={panel === "about"} onPress={() => setPanel("about")} />
        <BottomItem label="Settings" icon="settings" active={panel === "settings"} onPress={() => setPanel("settings")} />
      </View>}

      <Modal visible={drawerOpen} transparent animationType="fade" onRequestClose={() => setDrawerOpen(false)}>
        <View style={styles.drawerRoot}>
          <Pressable accessibilityLabel="Close menu" style={styles.drawerScrim} onPress={() => setDrawerOpen(false)} />
          <View style={[styles.drawer, { width: Math.min(340, width * 0.88), paddingTop: Math.max(insets.top, 18) }]}>
            <View style={styles.drawerTop}>
              <Image source={require("@/assets/images/icon.png")} style={styles.drawerLogo} resizeMode="cover" />
              <View style={{ flex: 1 }}>
                <Text style={styles.drawerTitle}>GEOCENTRIX-LK</Text>
                <Text style={styles.drawerSub}>YOUR DIGITAL UNIVERSE</Text>
              </View>
              <Pressable accessibilityLabel="Close menu" onPress={() => setDrawerOpen(false)} style={styles.closeButton}>
                <AppIcon name="close" size={17} color={C.white} />
              </Pressable>
            </View>
            <Text style={styles.drawerSectionLabel}>GO TO</Text>
            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 22 }}>
              {SITE_SECTIONS.map((item) => (
                <DrawerLink key={item.id} label={item.label} icon={item.icon} selected={selectedId === item.id} onPress={() => selectSection(item)} />
              ))}
              <View style={styles.drawerDivider} />
              <Text style={styles.drawerSectionLabel}>QUICK TOOLS</Text>
              <DrawerLink label="Downloads" icon="download" onPress={() => { setDrawerOpen(false); setDownloadVisible(true); }} />
              <DrawerLink label="Account" icon="user" onPress={() => { setDrawerOpen(false); setPanel("account"); }} />
              <DrawerLink label="Cycle orientation" icon="refresh" onPress={() => { setDrawerOpen(false); cycleOrientation(); }} />
              <DrawerLink label="Clear site cache" icon="trash" onPress={() => { setDrawerOpen(false); clearWebsiteCache(); }} />
              <View style={styles.drawerDivider} />
              <DrawerLink label="About & credits" icon="info" onPress={() => { setDrawerOpen(false); setPanel("about"); }} />
              <DrawerLink label="App settings" icon="settings" onPress={() => { setDrawerOpen(false); setPanel("settings"); }} />
              <View style={styles.drawerCredit}>
                <Text style={styles.drawerCreditTitle}>CREATED BY BIG BOSS</Text>
                <Text style={styles.drawerCreditBody}>Community, media, and tools — in one place.</Text>
                <Text style={styles.drawerVersion}>VERSION {APP_VERSION}</Text>
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>

      <Modal visible={panel !== null} animationType="slide" presentationStyle="fullScreen" onRequestClose={closePanel}>
        <SafeAreaView style={styles.panelScreen} edges={["top", "bottom", "left", "right"]}>
          <View style={styles.panelHeader}>
            <Pressable accessibilityLabel="Back to app" onPress={closePanel} style={styles.panelBack}>
              <AppIcon name="back" size={19} color={C.white} />
            </Pressable>
            <Text style={styles.panelHeaderTitle}>{panel === "settings" ? "App settings" : panel === "account" ? "Your GEOCENTRIX" : "About & credits"}</Text>
            <View style={{ width: 42 }} />
          </View>
          {panel === "settings" ? (
            <ScrollView contentContainerStyle={styles.panelContent}>
              <Text style={styles.panelEyebrow}>PERSONALIZE YOUR APP</Text>
              <Text style={styles.panelTitle}>Settings</Text>
              <Text style={styles.panelIntro}>Manage this app’s supported Android access and embedded website data.</Text>
              <View style={styles.settingCard}>
                <View style={styles.settingIconBox}><AppIcon name="bell" size={20} color={C.cyan} /></View>
                <View style={styles.settingTextWrap}>
                  <Text style={styles.settingTitle}>Notifications</Text>
                  <Text style={styles.settingDescription}>Permission status: {permissionLabel}. Only needed if you want app notifications.</Text>
                </View>
                <View style={[styles.statusDot, { backgroundColor: permissionState === "granted" ? C.green : permissionState === "denied" ? C.red : C.dim }]} />
              </View>
              {permissionState === "granted" ? (
                <View style={styles.infoNotice}><AppIcon name="check" size={16} color={C.green} /><Text style={styles.infoNoticeText}>Notifications are allowed by Android.</Text></View>
              ) : permissionState !== "unavailable" ? (
                <Pressable onPress={requestNotifications} style={styles.primaryAction}>
                  <AppIcon name="bell" size={17} color={C.white} />
                  <Text style={styles.primaryActionText}>{permissionState === "denied" ? "Review permission in Android settings" : "Allow notifications"}</Text>
                  <AppIcon name="chevron" size={16} color={C.white} />
                </Pressable>
              ) : (
                <View style={styles.infoNotice}><AppIcon name="info" size={16} color={C.blueSoft} /><Text style={styles.infoNoticeText}>Notification permission is available on Android only.</Text></View>
              )}
              {permissionState === "denied" ? (
                <Pressable onPress={() => void Linking.openSettings()} style={styles.secondaryAction}>
                  <Text style={styles.secondaryActionText}>Open Android app settings</Text>
                  <AppIcon name="external" size={15} color={C.blueSoft} />
                </Pressable>
              ) : null}
              <View style={styles.settingCard}>
                <View style={styles.settingIconBox}><AppIcon name="globe" size={20} color={C.green} /></View>
                <View style={styles.settingTextWrap}>
                  <Text style={styles.settingTitle}>Internet & network status</Text>
                  <Text style={styles.settingDescription}>Enabled in the app manifest. Android grants these standard permissions automatically.</Text>
                </View>
                <View style={[styles.statusDot, { backgroundColor: C.green }]} />
              </View>
              <Text style={styles.settingsGroupTitle}>DISPLAY & MEDIA</Text>
              <View style={styles.settingCard}>
                <View style={styles.settingIconBox}><AppIcon name="globe" size={20} color={C.cyan} /></View>
                <View style={styles.settingTextWrap}>
                  <Text style={styles.settingTitle}>Screen orientation</Text>
                  <Text style={styles.settingDescription}>
                    Current: {orientationMode === "auto" ? "Sensor / auto" : orientationMode === "landscape" ? "Landscape lock" : "Portrait lock"}. Tap cycle to change.
                  </Text>
                </View>
                <Pressable onPress={cycleOrientation} style={styles.smallOpenButton}>
                  <AppIcon name="refresh" size={15} color={C.white} />
                </Pressable>
              </View>
              <ExtraSettings
                settings={settings}
                onChange={updateSettings}
                notificationLabel={permissionLabel}
                notificationGranted={permissionState === "granted"}
                onRequestNotifications={requestNotifications}
                hasPassword={passwordExists}
                onSetupPassword={() => { setSetupPass1(""); setSetupPass2(""); setSetupPassVisible(true); }}
                onClearPassword={() => {
                  Alert.alert("Remove password lock?", "You will no longer need a password to open the app.", [
                    { text: "Cancel", style: "cancel" },
                    { text: "Remove", style: "destructive", onPress: () => {
                      void clearPassword().then(() => {
                        setPasswordExists(false);
                        updateSettings({ appLockEnabled: false });
                        setLocked(false);
                      });
                    }},
                  ]);
                }}
                onOpenDownloads={() => setDownloadVisible(true)}
                onCycleOrientation={cycleOrientation}
                onClearCache={clearWebsiteCache}
                onHardReload={reloadBrowser}
                orientationLabel={orientationMode === "auto" ? "Sensor / auto" : orientationMode === "landscape" ? "Landscape" : "Portrait"}
              />
              <Text style={styles.settingsGroupTitle}>WEBSITE DATA</Text>
              <View style={styles.settingCard}>
                <View style={styles.settingIconBox}><AppIcon name="shield" size={20} color={C.blueSoft} /></View>
                <View style={styles.settingTextWrap}>
                  <Text style={styles.settingTitle}>Site cache & history</Text>
                  <Text style={styles.settingDescription}>Clear the embedded browser cache and recent site navigation. This does not clear your entire app or website account.</Text>
                </View>
              </View>
              <Pressable onPress={clearWebsiteCache} style={styles.dangerAction}>
                <AppIcon name="trash" size={17} color={C.red} />
                <Text style={styles.dangerActionText}>Clear website cache</Text>
              </Pressable>
              {cacheCleared ? <Text style={styles.savedHint}>Website cache cleared. The selected page is reloading.</Text> : null}
              <Text style={styles.settingsGroupTitle}>DOWNLOADS & SAFETY</Text>
              <Pressable onPress={() => setDownloadVisible(true)} style={styles.secondaryAction}>
                <AppIcon name="download" size={17} color={C.blueSoft} />
                <Text style={styles.secondaryActionText}>{downloadInfo ? `Download manager · ${downloadInfo.status}` : "Open download manager"}</Text>
                <AppIcon name="chevron" size={15} color={C.blueSoft} />
              </Pressable>
              <View style={styles.privacyCard}>
                <AppIcon name="shield" size={18} color={C.green} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.privacyTitle}>Restricted WebView</Text>
                  <Text style={styles.privacyText}>HTTPS only, trusted-site navigation checks, mixed content and local-file access disabled. Downloads are HTTPS-only, type-allowlisted and saved in app-private storage. These checks are not antivirus scanning; use trusted sources and keep Android/WebView updated.</Text>
                </View>
              </View>
              <View style={styles.privacyCard}>
                <AppIcon name="shield" size={18} color={C.green} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.privacyTitle}>No unnecessary access</Text>
                  <Text style={styles.privacyText}>No contacts, camera, microphone, phone-state, or broad storage permission is requested. Android network permissions are normal install-time grants; private downloads need no storage permission.</Text>
                </View>
              </View>
              <Text style={styles.versionLine}>GEOCENTRIX-LK · Version {APP_VERSION}</Text>
            </ScrollView>
          ) : panel === "about" ? (
            <AboutPanel onOpenLink={openExternal} />
          ) : (
            <ScrollView contentContainerStyle={styles.panelContent}>
              <View style={styles.profileHero}>
                <Image source={require("@/assets/images/icon.png")} style={styles.profileLogo} resizeMode="cover" />
                <Text style={styles.profileTitle}>GEOCENTRIX-LK</Text>
                <Text style={styles.profileCaption}>Created by BIG BOSS · Version {APP_VERSION}</Text>
              </View>
              <View style={styles.accountCard}>
                <AppIcon name="globe" size={20} color={C.cyan} />
                <View style={styles.settingTextWrap}>
                  <Text style={styles.settingTitle}>Official website</Text>
                  <Text style={styles.settingDescription}>Your media and discovery hub.</Text>
                </View>
                <Pressable accessibilityLabel="Open official website" onPress={() => void openExternal(SITE_ORIGIN)} style={styles.smallOpenButton}>
                  <AppIcon name="external" size={16} color={C.white} />
                </Pressable>
              </View>
              <Pressable onPress={() => setPanel("about")} style={styles.primaryAction}>
                <AppIcon name="info" size={17} color={C.white} /><Text style={styles.primaryActionText}>About, community & credits</Text><AppIcon name="chevron" size={16} color={C.white} />
              </Pressable>
              <Text style={styles.settingsGroupTitle}>WEBSITE LOCAL ACCOUNT INFO</Text>
              {accountItems === null ? (
                <View style={styles.infoNotice}><ActivityIndicator size="small" color={C.cyan} /><Text style={styles.infoNoticeText}>Reading local profile data from the website…</Text></View>
              ) : accountItems.length === 0 ? (
                <View style={styles.infoNotice}><AppIcon name="info" size={16} color={C.blueSoft} /><Text style={styles.infoNoticeText}>No local profile or account values are saved by the website on this device yet. Open the website, sign in or set up your profile there, then check again.</Text></View>
              ) : (
                accountItems.map((item) => (
                  <View key={item.k} style={styles.accountCard}>
                    <View style={styles.settingTextWrap}>
                      <Text style={styles.settingDescription}>{item.k}</Text>
                      <Text style={styles.settingTitle}>{item.v}</Text>
                    </View>
                  </View>
                ))
              )}
              <Pressable onPress={() => browserRef.current?.requestAccount()} style={styles.secondaryAction}>
                <AppIcon name="refresh" size={15} color={C.blueSoft} /><Text style={styles.secondaryActionText}>Refresh</Text>
              </Pressable>
              <Text style={styles.settingsGroupTitle}>HISTORY & DATA</Text>
              <Text style={styles.settingDescription}>Recent downloads ({history.length}). Non-secret website data can be exported or imported on this device only.</Text>
              {history.slice(0, 8).map((h) => (
                <View key={h.id} style={styles.accountCard}>
                  <View style={styles.settingTextWrap}>
                    <Text style={styles.settingTitle}>{h.name}</Text>
                    <Text style={styles.settingDescription}>{h.status} · {(h.size / 1048576).toFixed(2)} MB · {new Date(h.at).toLocaleString()}</Text>
                  </View>
                </View>
              ))}
              <Pressable onPress={() => browserRef.current?.exportData()} style={styles.primaryAction}>
                <AppIcon name="download" size={17} color={C.white} /><Text style={styles.primaryActionText}>Export website data (this device)</Text>
              </Pressable>
              <Pressable onPress={() => {
                void (async () => {
                  try {
                    const raw = await AsyncStorage.getItem("geocentrix.export.backup.v1");
                    if (!raw) { Alert.alert("No backup", "Export data first from this or another session on this device."); return; }
                    browserRef.current?.importData(raw);
                  } catch {
                    Alert.alert("Import failed", "Could not read the local backup.");
                  }
                })();
              }} style={styles.secondaryAction}>
                <AppIcon name="refresh" size={15} color={C.blueSoft} /><Text style={styles.secondaryActionText}>Import last backup</Text>
              </Pressable>
              <Pressable onPress={() => {
                Alert.alert("Clear download history?", "This only clears the in-app download list.", [
                  { text: "Cancel", style: "cancel" },
                  { text: "Clear", style: "destructive", onPress: () => {
                    setHistory([]);
                    void AsyncStorage.removeItem("geocentrix.downloads.v6");
                  }},
                ]);
              }} style={styles.secondaryAction}>
                <AppIcon name="info" size={15} color={C.blueSoft} /><Text style={styles.secondaryActionText}>Clear download history</Text>
              </Pressable>
              <Text style={styles.accountFootnote}>Values are read from the website's own storage on this device. Tokens, passwords and session keys are never read or shown. Export skips secrets.</Text>
            </ScrollView>
          )}
        </SafeAreaView>
      </Modal>
      <Modal visible={downloadVisible} transparent animationType="fade" onRequestClose={() => setDownloadVisible(false)}>
        <View style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.78)", justifyContent: "center", padding: 22 }}>
          <View style={{ backgroundColor: C.panel, borderColor: C.line, borderWidth: 1, borderRadius: 18, padding: 18 }}>
            <Text style={{ color: C.white, fontSize: 17, fontWeight: "800" }}>Download manager</Text>
            {downloadInfo ? <>
              <Text style={{ color: C.blueSoft, marginTop: 12, fontSize: 12 }}>{downloadInfo.name}</Text>
              <Text style={{ color: C.muted, marginTop: 4, fontSize: 10 }}>Source: {downloadInfo.source}</Text>
              {downloadInfo.total > 0 ? <View style={{ height: 5, borderRadius: 4, backgroundColor: "#26334A", marginTop: 14, overflow: "hidden" }}><View style={{ height: 5, width: `${Math.max(0, Math.min(100, downloadInfo.bytes / downloadInfo.total * 100))}%`, backgroundColor: C.blue }} /></View> : null}
              <Text style={{ color: C.white, marginTop: 10, fontSize: 11 }}>{downloadInfo.status === "downloading" ? `${downloadInfo.total > 0 ? `${Math.floor(downloadInfo.bytes / downloadInfo.total * 100)}% · ` : ""}${(downloadInfo.bytes / 1048576).toFixed(2)} MB · ${(downloadInfo.speed / 1024).toFixed(1)} KB/s` : downloadInfo.status === "complete" ? "Download complete · saved in private app storage" : downloadInfo.status === "cancelled" ? "Download cancelled" : `Download failed: ${downloadInfo.error}`}</Text>
              <Text style={{ color: C.dim, marginTop: 7, fontSize: 9 }}>File-type checks reduce accidental executable downloads but cannot verify file contents or detect malware.</Text>
            </> : <Text style={{ color: C.muted, marginTop: 12, fontSize: 11 }}>No recent download in this session.</Text>}
            {history.length > 0 ? (
              <View style={{ marginTop: 16, maxHeight: 190 }}>
                <Text style={{ color: C.dim, fontSize: 8, fontWeight: "900", letterSpacing: 1.4, marginBottom: 6 }}>RECENT DOWNLOADS</Text>
                <ScrollView>
                  {history.map((item) => (
                    <View key={item.id} style={{ flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: "#1A2335" }}>
                      <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: item.status === "complete" ? C.green : item.status === "cancelled" ? C.dim : C.red }} />
                      <View style={{ flex: 1 }}>
                        <Text numberOfLines={1} style={{ color: C.white, fontSize: 10, fontWeight: "700" }}>{item.name}</Text>
                        <Text style={{ color: C.muted, fontSize: 8, marginTop: 2 }}>{item.source} · {item.status}{item.size > 0 ? ` · ${(item.size / 1048576).toFixed(1)} MB` : ""} · {new Date(item.at).toLocaleDateString()}</Text>
                      </View>
                    </View>
                  ))}
                </ScrollView>
              </View>
            ) : null}
            <View style={{ flexDirection: "row", justifyContent: "flex-end", gap: 10, marginTop: 18 }}>
              {downloadInfo?.status === "downloading" ? <Pressable onPress={cancelDownload} style={styles.closeAppButton}><Text style={styles.closeAppText}>Cancel download</Text></Pressable> : null}
              <Pressable onPress={() => setDownloadVisible(false)} style={styles.retryButton}><Text style={styles.retryText}>Done</Text></Pressable>
            </View>
          </View>
        </View>
      </Modal>
      <Modal visible={lockReady && locked} animationType="fade" onRequestClose={() => {}}>
        <View style={{ flex: 1, backgroundColor: "#05070D", justifyContent: "center", padding: 24 }}>
          <View style={{ backgroundColor: C.panel, borderRadius: 20, borderWidth: 1.5, borderColor: C.blue, padding: 22, shadowColor: C.cyan, shadowOpacity: 0.25, shadowRadius: 16, elevation: 10 }}>
            <Text style={{ color: C.white, fontSize: 19, fontWeight: "900", textAlign: "center", letterSpacing: 0.6 }}>GEOCENTRIX-LK locked</Text>
            <Text style={{ color: C.muted, fontSize: 12, textAlign: "center", marginTop: 10, lineHeight: 17 }}>
              Biometric unlock is attempted automatically. Or enter password.
            </Text>
            <TextInput
              value={lockInput}
              onChangeText={(v) => { setLockInput(v); setLockError(""); }}
              secureTextEntry
              placeholder="Password"
              placeholderTextColor={C.dim}
              style={{ marginTop: 18, borderWidth: 1.5, borderColor: C.line, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 13, color: C.white, backgroundColor: "#0A1220" }}
              onSubmitEditing={() => void unlockWithPassword()}
            />
            {lockError ? <Text style={{ color: C.red, marginTop: 8, fontSize: 11 }}>{lockError}</Text> : null}
            <Pressable onPress={() => void unlockWithPassword()} style={[styles.primaryAction, { marginTop: 14, borderWidth: 1.5, borderColor: C.cyan }]}>
              <Text style={styles.primaryActionText}>Unlock</Text>
            </Pressable>
            {settings.biometricUnlock ? (
              <Pressable onPress={() => void unlockWithBiometric()} style={[styles.secondaryAction, { justifyContent: "center", marginTop: 8, borderWidth: 1.5, borderColor: C.line, borderRadius: 12 }]}>
                <Text style={styles.secondaryActionText}>Retry biometric</Text>
              </Pressable>
            ) : null}
          </View>
        </View>
      </Modal>

      <Modal visible={setupPassVisible} transparent animationType="fade" onRequestClose={() => setSetupPassVisible(false)}>
        <View style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.78)", justifyContent: "center", padding: 22 }}>
          <View style={{ backgroundColor: C.panel, borderRadius: 18, borderWidth: 1, borderColor: C.line, padding: 18 }}>
            <Text style={{ color: C.white, fontSize: 16, fontWeight: "800" }}>Set app lock password</Text>
            <Text style={{ color: C.muted, fontSize: 10, marginTop: 8, lineHeight: 15 }}>Stored as a one-way hash on this device only. Minimum 4 characters.</Text>
            <TextInput
              value={setupPass1}
              onChangeText={setSetupPass1}
              secureTextEntry
              placeholder="New password"
              placeholderTextColor={C.dim}
              style={{ marginTop: 14, borderWidth: 1, borderColor: C.line, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, color: C.white }}
            />
            <TextInput
              value={setupPass2}
              onChangeText={setSetupPass2}
              secureTextEntry
              placeholder="Confirm password"
              placeholderTextColor={C.dim}
              style={{ marginTop: 10, borderWidth: 1, borderColor: C.line, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, color: C.white }}
            />
            <View style={{ flexDirection: "row", justifyContent: "flex-end", gap: 10, marginTop: 16 }}>
              <Pressable onPress={() => setSetupPassVisible(false)} style={styles.closeAppButton}><Text style={styles.closeAppText}>Cancel</Text></Pressable>
              <Pressable onPress={() => void saveNewPassword()} style={styles.retryButton}><Text style={styles.retryText}>Save</Text></Pressable>
            </View>
          </View>
        </View>
      </Modal>

      {splashVisible ? (
        <View style={styles.splashOverlay}>
          <View style={styles.splashCard}>
            <Animated.Image
              source={require("@/assets/images/icon.png")}
              style={[styles.splashLogo, { transform: [{ scale: splashScale }] }]}
              resizeMode="cover"
            />
            <Text style={styles.splashTitle}>GEOCENTRIX-LK</Text>
            <Text style={styles.splashCreator}>Create By BIG BOSS</Text>
            <Text style={styles.splashPowered}>Powered By GEOCENTRIX-LK</Text>
            <View style={styles.splashLoading}><ActivityIndicator color={C.cyan} size="small" /><Text style={styles.splashLoadingText}>CONNECTING TO YOUR HUB</Text></View>
          </View>
          <Text style={styles.splashVersion}>VERSION {APP_VERSION}</Text>
        </View>
      ) : null}
    </SafeAreaView>
  );
}

function BottomItem({ label, icon, active, onPress }: { label: string; icon: IconName; active: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected: active }} onPress={onPress} style={styles.bottomItem}>
      <AppIcon name={icon} size={19} color={active ? C.cyan : C.dim} />
      <Text style={[styles.bottomLabel, active && styles.bottomLabelActive]}>{label}</Text>
      {active ? <View style={styles.bottomActiveLine} /> : null}
    </Pressable>
  );
}

function DrawerLink({ label, icon, selected = false, onPress }: { label: string; icon: IconName; selected?: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={[styles.drawerLink, selected && styles.drawerLinkActive]}>
      <AppIcon name={icon} size={18} color={selected ? C.cyan : C.blueSoft} />
      <Text style={[styles.drawerLinkText, selected && styles.drawerLinkTextActive]}>{label}</Text>
      {selected ? <View style={styles.drawerSelectedDot} /> : <AppIcon name="chevron" size={15} color={C.dim} />}
    </Pressable>
  );
}

function AboutPanel({ onOpenLink }: { onOpenLink: (url: string) => void }) {
  return (
    <ScrollView contentContainerStyle={styles.panelContent}>
      <View style={styles.aboutBrandCard}>
        <Image source={require("@/assets/images/icon.png")} style={styles.aboutLogo} resizeMode="cover" />
        <View style={{ flex: 1 }}>
          <Text style={styles.aboutBrandName}>GEOCENTRIX-LK</Text>
          <Text style={styles.aboutBrandMeta}>CREATED BY BIG BOSS</Text>
          <Text style={styles.aboutBrandMeta}>POWERED BY GEOCENTRIX-LK · V{APP_VERSION}</Text>
        </View>
      </View>
      <Text style={styles.panelIntro}>Community, media and discovery — connected through one hub.</Text>
      <AboutGroup title="OFFICIAL & COMMUNITY" items={SOCIAL_LINKS.map((link) => ({ title: link.label, detail: link.value, url: link.url }))} onOpenLink={onOpenLink} />
      <View style={styles.aboutGroup}>
        <Text style={styles.aboutGroupTitle}>OWNER</Text>
        <View style={styles.ownerCard}><Text style={styles.ownerName}>BIG BOSS</Text><Text style={styles.ownerDetail}>WhatsApp · @bb_geocentrix_owner</Text><Text style={styles.ownerDetail}>Signal · @bb_geocentrix_owner.01</Text></View>
      </View>
      <AboutTags title="RESOURCE & DATA SYSTEMS" tags={RESOURCE_SYSTEMS} />
      <AboutTags title="AI HELPERS" tags={AI_HELPERS} />
      <AboutTags title="HELPERS & CONTRIBUTORS" tags={CONTRIBUTORS} />
      <AboutTags title="COMMUNITY PARTNERS" tags={PARTNERS} />
      <Text style={styles.aboutBottom}>Thank you to the people and communities supporting GEOCENTRIX-LK.</Text>
    </ScrollView>
  );
}

function AboutGroup({ title, items, onOpenLink }: { title: string; items: { title: string; detail: string; url: string }[]; onOpenLink: (url: string) => void }) {
  return (
    <View style={styles.aboutGroup}>
      <Text style={styles.aboutGroupTitle}>{title}</Text>
      {items.map((item) => (
        <Pressable key={item.title} onPress={() => onOpenLink(item.url)} style={styles.socialRow}>
          <View style={styles.socialIcon}><AppIcon name="link" size={15} color={C.cyan} /></View>
          <View style={{ flex: 1 }}><Text style={styles.socialTitle}>{item.title}</Text><Text numberOfLines={1} style={styles.socialDetail}>{item.detail}</Text></View>
          <AppIcon name="external" size={14} color={C.dim} />
        </Pressable>
      ))}
    </View>
  );
}

function AboutTags({ title, tags }: { title: string; tags: string[] }) {
  return (
    <View style={styles.aboutGroup}>
      <Text style={styles.aboutGroupTitle}>{title}</Text>
      <View style={styles.tagWrap}>{tags.map((tag) => <View key={tag} style={styles.tag}><Text style={styles.tagText}>{tag}</Text></View>)}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.bg },
  header: { paddingHorizontal: 6, paddingBottom: 2, borderBottomWidth: 1, borderBottomColor: "#17233A" },
  brandRow: { flexDirection: "row", alignItems: "center", minHeight: 38 },
  brandLogo: { width: 40, height: 40, borderRadius: 12, borderWidth: 1.5, borderColor: C.cyan, backgroundColor: C.bg, shadowColor: C.cyan, shadowOpacity: 0.35, shadowRadius: 6, elevation: 3 },
  brandCopy: { flex: 1, marginLeft: 10 },
  brandTitle: { color: C.white, fontSize: 15, fontWeight: "900", letterSpacing: 1.3 },
  brandCreator: { color: C.blueSoft, fontSize: 7, fontWeight: "700", letterSpacing: 1.2, marginTop: 1 },
  brandVersion: { color: C.dim, fontSize: 7, letterSpacing: 1.0, marginTop: 1 },
  accountButton: { width: 36, height: 36, borderRadius: 11, borderWidth: 1, borderColor: C.line, backgroundColor: "#10182A", alignItems: "center", justifyContent: "center" },
  browserCardFull: { borderRadius: 0, borderWidth: 0, maxWidth: undefined },
  secondHeaderRow: { flexDirection: "row", alignItems: "center", marginTop: 3 },
  menuButton: { height: 30, flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 8, borderWidth: 1, borderColor: C.line, borderRadius: 9, backgroundColor: "#101522" },
  menuText: { fontSize: 8, color: C.white, letterSpacing: 1.1, fontWeight: "800" },
  headerSpacer: { flex: 1 },
  content: { flex: 1, paddingHorizontal: 2, paddingTop: 2, alignItems: "center" },
  sectionHeading: { width: "100%", maxWidth: 900, flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 2 },
  pageTitle: { color: C.white, fontSize: 18, fontWeight: "800", marginTop: 0 },
  refreshButton: { width: 32, height: 32, borderRadius: 10, alignItems: "center", justifyContent: "center", backgroundColor: C.panel, borderColor: C.line, borderWidth: 1 },
  sectionScroller: { flexGrow: 0, width: "100%", maxWidth: 900, marginBottom: 4 },
  sectionStrip: { flexDirection: "row", gap: 5, paddingRight: 8 },
  sectionChip: { flexDirection: "row", alignItems: "center", gap: 5, borderRadius: 12, height: 32, paddingHorizontal: 11, backgroundColor: C.panel, borderWidth: 1.5, borderColor: "#1A2A4A" },
  sectionChipActive: { backgroundColor: "#112347", borderColor: C.cyan, shadowColor: C.cyan, shadowOpacity: 0.35, shadowRadius: 6, elevation: 3 },
  sectionChipText: { color: C.muted, fontSize: 10, fontWeight: "700", letterSpacing: 0.2 },
  sectionChipTextActive: { color: C.white },
  browserCard: { flex: 1, alignSelf: "stretch", width: "100%", borderRadius: 14, overflow: "hidden", borderColor: "#2A4A8A", borderWidth: 1.5, backgroundColor: "#06080E", shadowColor: C.blue, shadowOpacity: 0.22, shadowRadius: 14, shadowOffset: { width: 0, height: 0 }, elevation: 6 },
  browserTopbar: { height: 18, flexDirection: "row", alignItems: "center", paddingHorizontal: 6, gap: 5, borderBottomWidth: 1, borderBottomColor: "#1B2C49", backgroundColor: "#0E1420" },
  secureMark: { width: 22, height: 22, borderRadius: 7, alignItems: "center", justifyContent: "center", backgroundColor: "#122821" },
  addressSpacer: { flex: 1 },
  browserControl: { width: 28, height: 28, borderRadius: 8, alignItems: "center", justifyContent: "center", backgroundColor: "#17243D" },
  browserViewport: { flex: 1, minHeight: 180, position: "relative", backgroundColor: C.bg },
  webView: { flex: 1, backgroundColor: C.bg },
  loadingOverlay: { ...StyleSheet.absoluteFill, backgroundColor: "rgba(5,8,16,0.97)", alignItems: "center", justifyContent: "center", padding: 24 },
  loadingGlow: { width: 76, height: 76, borderRadius: 26, padding: 8, borderWidth: 1.5, borderColor: "#2C58A8", backgroundColor: "#0B162A", marginBottom: 16, shadowColor: C.cyan, shadowOpacity: 0.4, shadowRadius: 12, elevation: 6 },
  loadingLogo: { width: "100%", height: "100%", borderRadius: 18 },
  loadingTitle: { color: C.white, fontSize: 13, fontWeight: "800", marginTop: 14, letterSpacing: 0.4 },
  loadingSubtitle: { color: C.muted, fontSize: 11, marginTop: 6 },
  progressTrack: { width: 152, height: 7, marginTop: 18, borderRadius: 8, backgroundColor: "#121A2E", overflow: "hidden", borderWidth: 1.5, borderColor: "rgba(47,91,255,0.5)", shadowColor: C.cyan, shadowRadius: 10, shadowOffset: { width: 0, height: 0 }, elevation: 5 },
  progressBar: { height: "100%", backgroundColor: C.cyan, borderRadius: 6 },
  errorOverlay: { ...StyleSheet.absoluteFill, backgroundColor: "#080B12", alignItems: "center", justifyContent: "center", padding: 30 },
  errorIcon: { width: 53, height: 53, borderRadius: 18, backgroundColor: "#10213A", borderColor: "#29416F", borderWidth: 1, alignItems: "center", justifyContent: "center", marginBottom: 15 },
  errorTitle: { color: C.white, fontWeight: "800", fontSize: 16 },
  errorMessage: { color: C.muted, textAlign: "center", fontSize: 11, lineHeight: 18, marginTop: 8, maxWidth: 270 },
  errorActions: { flexDirection: "row", alignItems: "center", justifyContent: "center", flexWrap: "wrap", gap: 9, marginTop: 17 },
  retryButton: { marginTop: 17, flexDirection: "row", gap: 8, height: 38, paddingHorizontal: 16, borderRadius: 11, backgroundColor: C.blue, alignItems: "center", justifyContent: "center" },
  retryText: { color: C.white, fontSize: 11, fontWeight: "800" },
  closeAppButton: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, height: 38, paddingHorizontal: 12, borderRadius: 11, backgroundColor: C.panelRaised, borderWidth: 1, borderColor: C.line },
  closeAppText: { color: C.muted, fontSize: 10, fontWeight: "700" },
  splashOverlay: { ...StyleSheet.absoluteFill, zIndex: 999, alignItems: "center", justifyContent: "center", padding: 24, backgroundColor: C.bg },
  splashCard: { width: "100%", maxWidth: 330, alignItems: "center", paddingVertical: 27, paddingHorizontal: 22, borderRadius: 24, backgroundColor: "#0D111A", borderColor: "#23457C", borderWidth: 1, shadowColor: C.blue, shadowOpacity: 0.18, shadowRadius: 25, shadowOffset: { width: 0, height: 0 }, elevation: 8 },
  splashLogo: { width: 132, height: 132, borderRadius: 34, borderWidth: 1, borderColor: "#2F579B" },
  splashTitle: { color: C.white, fontSize: 20, fontWeight: "900", letterSpacing: 1.5, marginTop: 19 },
  splashCreator: { color: C.blueSoft, fontSize: 11, fontWeight: "700", letterSpacing: 0.5, marginTop: 7 },
  splashPowered: { color: C.muted, fontSize: 8, letterSpacing: 1.15, marginTop: 7 },
  splashLoading: { flexDirection: "row", alignItems: "center", gap: 9, marginTop: 25 },
  splashLoadingText: { color: C.dim, fontSize: 7, letterSpacing: 1.15, fontWeight: "800" },
  splashVersion: { position: "absolute", bottom: 23, color: C.dim, fontSize: 8, letterSpacing: 1.4, fontWeight: "700" },
  footerCaption: { color: C.dim, fontSize: 7, letterSpacing: 1.1, fontWeight: "700", paddingVertical: 8 },
  footerDivider: { color: C.blue, paddingHorizontal: 3 },
  bottomBar: { minHeight: 54, flexDirection: "row", alignItems: "center", justifyContent: "space-around", paddingHorizontal: 6, paddingTop: 4, borderTopWidth: 1, borderTopColor: "#1A2740", backgroundColor: "#0B0C10" },
  bottomItem: { minWidth: 52, minHeight: 43, alignItems: "center", justifyContent: "center", gap: 3, position: "relative" },
  bottomLabel: { color: C.dim, fontSize: 8, fontWeight: "700" },
  bottomLabelActive: { color: C.cyan },
  bottomActiveLine: { position: "absolute", bottom: -6, width: 19, height: 2, backgroundColor: C.blue, borderRadius: 2 },
  drawerRoot: { flex: 1, flexDirection: "row", backgroundColor: "rgba(0,0,0,0.60)" },
  drawerScrim: { ...StyleSheet.absoluteFill },
  drawer: { height: "100%", paddingHorizontal: 17, paddingBottom: 12, backgroundColor: "#0A0D15", borderRightWidth: 1, borderRightColor: "#2A3C5E" },
  drawerTop: { flexDirection: "row", alignItems: "center", gap: 11, paddingBottom: 22, borderBottomWidth: 1, borderBottomColor: "#1D2A41" },
  drawerLogo: { width: 42, height: 42, borderRadius: 13, borderWidth: 1, borderColor: C.line },
  drawerTitle: { color: C.white, fontSize: 13, fontWeight: "900", letterSpacing: 0.8 },
  drawerSub: { color: C.blueSoft, fontSize: 7, letterSpacing: 1.25, fontWeight: "800", marginTop: 4 },
  closeButton: { width: 31, height: 31, borderRadius: 10, backgroundColor: C.panelRaised, alignItems: "center", justifyContent: "center" },
  drawerSectionLabel: { color: C.dim, fontSize: 8, fontWeight: "800", letterSpacing: 1.7, marginTop: 19, marginBottom: 8 },
  drawerLink: { minHeight: 43, flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 11, marginBottom: 4, borderRadius: 10, borderWidth: 1, borderColor: "transparent" },
  drawerLinkActive: { backgroundColor: "#101E37", borderColor: "#203D6B" },
  drawerLinkText: { flex: 1, color: C.muted, fontSize: 11, fontWeight: "600" },
  drawerLinkTextActive: { color: C.white, fontWeight: "800" },
  drawerSelectedDot: { width: 5, height: 5, borderRadius: 3, backgroundColor: C.cyan },
  drawerDivider: { height: 1, backgroundColor: "#1D2A41", marginVertical: 12 },
  drawerCredit: { padding: 13, marginTop: 18, backgroundColor: "#0E1524", borderRadius: 12, borderWidth: 1, borderColor: C.line },
  drawerCreditTitle: { color: C.white, fontSize: 9, fontWeight: "800", letterSpacing: 0.8 },
  drawerCreditBody: { color: C.muted, fontSize: 9, lineHeight: 15, marginTop: 7 },
  drawerVersion: { color: C.dim, fontSize: 8, marginTop: 10, letterSpacing: 0.8 },
  panelScreen: { flex: 1, backgroundColor: C.bg },
  panelHeader: { minHeight: 55, flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 15, borderBottomWidth: 1, borderBottomColor: "#1A2740" },
  panelBack: { width: 38, height: 38, borderRadius: 12, alignItems: "center", justifyContent: "center", backgroundColor: C.panel, borderWidth: 1, borderColor: C.line },
  panelHeaderTitle: { color: C.white, fontWeight: "800", fontSize: 14 },
  panelContent: { padding: 18, paddingBottom: 35 },
  panelEyebrow: { color: C.blueSoft, fontSize: 8, letterSpacing: 1.7, fontWeight: "800", marginTop: 8 },
  panelTitle: { color: C.white, fontSize: 26, fontWeight: "900", marginTop: 5 },
  panelIntro: { color: C.muted, fontSize: 11, lineHeight: 18, marginTop: 8, marginBottom: 18 },
  settingCard: { flexDirection: "row", alignItems: "center", gap: 12, padding: 13, backgroundColor: C.panel, borderWidth: 1, borderColor: C.line, borderRadius: 14, marginTop: 8 },
  settingIconBox: { width: 38, height: 38, borderRadius: 12, backgroundColor: "#11213D", alignItems: "center", justifyContent: "center" },
  settingTextWrap: { flex: 1 },
  settingTitle: { color: C.white, fontSize: 11, fontWeight: "800" },
  settingDescription: { color: C.muted, fontSize: 9, lineHeight: 15, marginTop: 4 },
  statusDot: { width: 8, height: 8, borderRadius: 4 },
  primaryAction: { minHeight: 46, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 9, paddingHorizontal: 14, marginTop: 10, borderRadius: 14, backgroundColor: C.blue, borderWidth: 1.5, borderColor: "#5A8AFF", shadowColor: C.blue, shadowOpacity: 0.4, shadowRadius: 8, elevation: 4 },
  primaryActionText: { color: C.white, fontSize: 11, fontWeight: "800", flex: 1, letterSpacing: 0.2 },
  secondaryAction: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", padding: 12 },
  secondaryActionText: { color: C.blueSoft, fontSize: 10, fontWeight: "700" },
  infoNotice: { flexDirection: "row", alignItems: "center", gap: 9, padding: 12, marginTop: 9, borderRadius: 11, backgroundColor: "#0D1B18", borderWidth: 1, borderColor: "#20473E" },
  infoNoticeText: { color: C.muted, fontSize: 9, flex: 1 },
  settingsGroupTitle: { color: C.dim, fontSize: 8, fontWeight: "900", letterSpacing: 1.6, marginTop: 25, marginBottom: 4 },
  dangerAction: { flexDirection: "row", alignItems: "center", gap: 9, height: 43, marginTop: 9, paddingHorizontal: 13, borderRadius: 11, borderWidth: 1, borderColor: "#5B2933", backgroundColor: "#201016" },
  dangerActionText: { color: C.red, fontSize: 10, fontWeight: "800" },
  savedHint: { color: C.green, fontSize: 9, marginTop: 8 },
  privacyCard: { flexDirection: "row", alignItems: "flex-start", gap: 10, padding: 13, marginTop: 21, backgroundColor: "#0D1916", borderWidth: 1, borderColor: "#20473E", borderRadius: 13 },
  privacyTitle: { color: C.white, fontSize: 10, fontWeight: "800" },
  privacyText: { color: C.muted, fontSize: 9, lineHeight: 15, marginTop: 4 },
  versionLine: { color: C.dim, textAlign: "center", fontSize: 8, letterSpacing: 1, marginTop: 22 },
  profileHero: { alignItems: "center", paddingVertical: 23, marginBottom: 17 },
  profileLogo: { width: 105, height: 105, borderRadius: 28, borderWidth: 1, borderColor: C.line },
  profileTitle: { color: C.white, fontSize: 18, fontWeight: "900", letterSpacing: 1.1, marginTop: 14 },
  profileCaption: { color: C.blueSoft, fontSize: 9, marginTop: 5 },
  accountCard: { flexDirection: "row", alignItems: "center", gap: 12, padding: 13, backgroundColor: C.panel, borderRadius: 14, borderWidth: 1, borderColor: C.line },
  smallOpenButton: { width: 34, height: 34, borderRadius: 10, backgroundColor: C.blue, alignItems: "center", justifyContent: "center" },
  accountFootnote: { color: C.dim, fontSize: 9, lineHeight: 15, marginTop: 15, textAlign: "center" },
  aboutBrandCard: { flexDirection: "row", alignItems: "center", gap: 13, padding: 13, backgroundColor: C.panel, borderWidth: 1, borderColor: C.line, borderRadius: 15 },
  aboutLogo: { width: 55, height: 55, borderRadius: 15, borderWidth: 1, borderColor: C.line },
  aboutBrandName: { color: C.white, fontSize: 15, fontWeight: "900", letterSpacing: 0.8 },
  aboutBrandMeta: { color: C.blueSoft, fontSize: 7, letterSpacing: 1, marginTop: 4 },
  aboutGroup: { marginTop: 19 },
  aboutGroupTitle: { color: C.blueSoft, fontSize: 8, fontWeight: "900", letterSpacing: 1.45, marginBottom: 9 },
  socialRow: { minHeight: 49, flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 10, borderBottomWidth: 1, borderBottomColor: "#1A2335" },
  socialIcon: { width: 29, height: 29, alignItems: "center", justifyContent: "center", backgroundColor: "#12213A", borderRadius: 9 },
  socialTitle: { color: C.white, fontSize: 10, fontWeight: "700" },
  socialDetail: { color: C.muted, fontSize: 8, marginTop: 3 },
  ownerCard: { padding: 13, borderRadius: 12, borderWidth: 1, borderColor: C.line, backgroundColor: C.panel },
  ownerName: { color: C.white, fontWeight: "900", fontSize: 11, letterSpacing: 0.8 },
  ownerDetail: { color: C.muted, fontSize: 9, marginTop: 6 },
  tagWrap: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  tag: { borderWidth: 1, borderColor: "#273B60", backgroundColor: "#0E1727", paddingHorizontal: 9, paddingVertical: 7, borderRadius: 9 },
  tagText: { color: "#C3D0E6", fontSize: 8, fontWeight: "600" },
  aboutBottom: { color: C.dim, fontSize: 9, lineHeight: 15, textAlign: "center", marginTop: 23 },
});
